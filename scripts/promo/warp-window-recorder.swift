import AVFoundation
import CoreGraphics
import CoreMedia
import CoreVideo
import Foundation
import ImageIO
import ScreenCaptureKit
import UniformTypeIdentifiers

// warp-window-recorder.swift
// Native macOS ScreenCaptureKit single-window Retina 60fps MP4 recorder & PNG snapshotter for Warp.
//
// Usage:
//   warp-window-recorder --check
//   warp-window-recorder --snapshot <out.png> [--owner Warp]
//   warp-window-recorder --record <out.mp4> --stop-file <stop.flag> [--fps 60] [--owner Warp]

struct Config {
  var mode: String = "check"
  var outputPath: String = ""
  var stopFile: String = ""
  var ownerMatch: String = "warp"
  var fps: Int = 60
  var maxSeconds: Double = 120.0
}

func parseArgs() -> Config {
  var cfg = Config()
  let args = Array(CommandLine.arguments.dropFirst())
  var i = 0
  while i < args.count {
    switch args[i] {
    case "--check":
      cfg.mode = "check"
    case "--snapshot":
      cfg.mode = "snapshot"
      if i + 1 < args.count { cfg.outputPath = args[i + 1]; i += 1 }
    case "--record":
      cfg.mode = "record"
      if i + 1 < args.count { cfg.outputPath = args[i + 1]; i += 1 }
    case "--stop-file":
      if i + 1 < args.count { cfg.stopFile = args[i + 1]; i += 1 }
    case "--owner":
      if i + 1 < args.count { cfg.ownerMatch = args[i + 1].lowercased(); i += 1 }
    case "--fps":
      if i + 1 < args.count, let v = Int(args[i + 1]) { cfg.fps = max(15, min(60, v)); i += 1 }
    case "--max-seconds":
      if i + 1 < args.count, let v = Double(args[i + 1]) { cfg.maxSeconds = v; i += 1 }
    default:
      break
    }
    i += 1
  }
  return cfg
}

func findTargetWindow(content: SCShareableContent, ownerMatch: String) -> SCWindow? {
  let candidates = content.windows.filter { win in
    guard let app = win.owningApplication else { return false }
    let name = app.applicationName.lowercased()
    let bundle = app.bundleIdentifier.lowercased()
    let matchesOwner = name.contains(ownerMatch) || bundle.contains(ownerMatch)
    return matchesOwner && win.isOnScreen && win.frame.width >= 500 && win.frame.height >= 350
  }
  return candidates.max(by: { ($0.frame.width * $0.frame.height) < ($1.frame.width * $1.frame.height) })
}

final class WindowRecorder: NSObject, SCStreamOutput, SCStreamDelegate, @unchecked Sendable {
  private let writer: AVAssetWriter
  private let input: AVAssetWriterInput
  private let adaptor: AVAssetWriterInputPixelBufferAdaptor
  private let queue = DispatchQueue(label: "tianshu.warp.recorder")
  private var startedSession = false
  private var firstPts: CMTime = .zero
  private var lastPts: CMTime = .zero
  private var lastPixelBuffer: CVPixelBuffer?
  private var isFinishing = false
  private(set) var frameCount: Int = 0

  init(outputURL: URL, width: Int, height: Int, fps: Int) throws {
    if FileManager.default.fileExists(atPath: outputURL.path) {
      try FileManager.default.removeItem(at: outputURL)
    }
    writer = try AVAssetWriter(outputURL: outputURL, fileType: .mp4)
    let compression: [String: Any] = [
      AVVideoAverageBitRateKey: max(12_000_000, width * height * 4),
      AVVideoExpectedSourceFrameRateKey: fps,
      AVVideoMaxKeyFrameIntervalKey: fps,
      AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
    ]
    let settings: [String: Any] = [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: width,
      AVVideoHeightKey: height,
      AVVideoCompressionPropertiesKey: compression,
    ]
    input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
    input.expectsMediaDataInRealTime = true
    let attrs: [String: Any] = [
      kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_32BGRA),
      kCVPixelBufferWidthKey as String: width,
      kCVPixelBufferHeightKey as String: height,
    ]
    adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: input,
      sourcePixelBufferAttributes: attrs
    )
    super.init()
    guard writer.canAdd(input) else {
      throw NSError(domain: "WarpRecorder", code: 2, userInfo: [NSLocalizedDescriptionKey: "Cannot add video input"])
    }
    writer.add(input)
  }

  func start() throws {
    guard writer.startWriting() else {
      throw writer.error ?? NSError(domain: "WarpRecorder", code: 3, userInfo: [NSLocalizedDescriptionKey: "Failed to start writing"])
    }
  }

  var sampleQueue: DispatchQueue { queue }

  func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of outputType: SCStreamOutputType) {
    guard outputType == .screen, !isFinishing, CMSampleBufferDataIsReady(sampleBuffer) else { return }
    guard
      let attachmentsArray = CMSampleBufferGetSampleAttachmentsArray(sampleBuffer, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
      let attachments = attachmentsArray.first,
      let rawStatus = attachments[.status] as? Int,
      let status = SCFrameStatus(rawValue: rawStatus),
      status == .complete,
      let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer)
    else {
      return
    }

    let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
    if !startedSession {
      writer.startSession(atSourceTime: pts)
      startedSession = true
      firstPts = pts
      lastPts = pts
    }
    if pts < lastPts { return }
    if input.isReadyForMoreMediaData {
      if adaptor.append(pixelBuffer, withPresentationTime: pts) {
        lastPts = pts
        lastPixelBuffer = pixelBuffer
        frameCount += 1
      }
    }
  }

  func stream(_ stream: SCStream, didStopWithError error: Error) {
    fputs("SCStream stopped with error: \(error.localizedDescription)\n", stderr)
  }

  func finish() async {
    await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
      queue.async {
        self.isFinishing = true
        if self.startedSession, let pb = self.lastPixelBuffer, self.input.isReadyForMoreMediaData {
          let nowHost = CMClockGetTime(CMClockGetHostTimeClock())
          if nowHost > self.lastPts {
            _ = self.adaptor.append(pb, withPresentationTime: nowHost)
          }
        }
        self.input.markAsFinished()
        self.writer.finishWriting {
          cont.resume()
        }
      }
    }
  }
}

func saveCGImage(_ image: CGImage, to path: String) throws {
  let url = URL(fileURLWithPath: path)
  guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
    throw NSError(domain: "WarpRecorder", code: 4, userInfo: [NSLocalizedDescriptionKey: "Failed to create PNG destination"])
  }
  CGImageDestinationAddImage(dest, image, nil)
  if !CGImageDestinationFinalize(dest) {
    throw NSError(domain: "WarpRecorder", code: 5, userInfo: [NSLocalizedDescriptionKey: "Failed to write PNG"])
  }
}

@main
struct Main {
  static func main() async {
    // Initialize CoreGraphics WindowServer connection before ScreenCaptureKit async calls
    _ = CGMainDisplayID()
    let cfg = parseArgs()
    do {
      let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
      guard let win = findTargetWindow(content: content, ownerMatch: cfg.ownerMatch) else {
        fputs("ERROR: No on-screen Warp window found (make sure Warp is open and not minimized).\n", stderr)
        Foundation.exit(2)
      }
      let filter = SCContentFilter(desktopIndependentWindow: win)
      let scale = Double(filter.pointPixelScale)
      let pixelW = max(640, (Int((Double(win.frame.width) * scale).rounded()) / 2) * 2)
      let pixelH = max(400, (Int((Double(win.frame.height) * scale).rounded()) / 2) * 2)

      if cfg.mode == "check" {
        print("OK windowID=\(win.windowID) app=\(win.owningApplication?.applicationName ?? "?") size=\(pixelW)x\(pixelH) scale=\(scale)")
        Foundation.exit(0)
      }

      let streamCfg = SCStreamConfiguration()
      streamCfg.width = pixelW
      streamCfg.height = pixelH
      streamCfg.minimumFrameInterval = CMTime(value: 1, timescale: CMTimeScale(cfg.fps))
      streamCfg.pixelFormat = kCVPixelFormatType_32BGRA
      streamCfg.showsCursor = false
      streamCfg.scalesToFit = true
      if #available(macOS 14.0, *) {
        streamCfg.ignoreShadowsSingleWindow = false
      }

      if cfg.mode == "snapshot" {
        guard !cfg.outputPath.isEmpty else {
          fputs("ERROR: --snapshot requires output path\n", stderr)
          Foundation.exit(1)
        }
        if #available(macOS 14.0, *) {
          let img = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: streamCfg)
          try saveCGImage(img, to: cfg.outputPath)
          print("SNAPSHOT_OK \(cfg.outputPath) \(img.width)x\(img.height)")
          Foundation.exit(0)
        } else {
          fputs("ERROR: macOS 14+ required for SCScreenshotManager\n", stderr)
          Foundation.exit(1)
        }
      }

      guard !cfg.outputPath.isEmpty else {
        fputs("ERROR: --record requires output path\n", stderr)
        Foundation.exit(1)
      }

      let outURL = URL(fileURLWithPath: cfg.outputPath)
      let recorder = try WindowRecorder(outputURL: outURL, width: pixelW, height: pixelH, fps: cfg.fps)
      try recorder.start()

      let stream = SCStream(filter: filter, configuration: streamCfg, delegate: recorder)
      try stream.addStreamOutput(recorder, type: .screen, sampleHandlerQueue: recorder.sampleQueue)
      try await stream.startCapture()
      print("RECORDING_STARTED windowID=\(win.windowID) size=\(pixelW)x\(pixelH) fps=\(cfg.fps)")
      fflush(stdout)

      var stopRequested = false
      let sigIntSrc = DispatchSource.makeSignalSource(signal: SIGINT, queue: .global())
      let sigTermSrc = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .global())
      signal(SIGINT, SIG_IGN)
      signal(SIGTERM, SIG_IGN)
      sigIntSrc.setEventHandler { stopRequested = true }
      sigTermSrc.setEventHandler { stopRequested = true }
      sigIntSrc.resume()
      sigTermSrc.resume()

      let startDate = Date()
      while !stopRequested && Date().timeIntervalSince(startDate) < cfg.maxSeconds {
        if !cfg.stopFile.isEmpty && FileManager.default.fileExists(atPath: cfg.stopFile) {
          stopRequested = true
          break
        }
        try await Task.sleep(nanoseconds: 100_000_000)
      }

      try? await stream.stopCapture()
      await recorder.finish()
      print("RECORDING_SAVED path=\(cfg.outputPath) frames=\(recorder.frameCount)")
      Foundation.exit(0)
    } catch {
      fputs("SCREEN_CAPTURE_ERROR: \(error.localizedDescription)\n", stderr)
      Foundation.exit(1)
    }
  }
}
