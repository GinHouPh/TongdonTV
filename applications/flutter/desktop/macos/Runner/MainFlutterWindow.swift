import Cocoa
import FlutterMacOS

class MainFlutterWindow: NSWindow {
  private var windowChannel: FlutterMethodChannel?

  override func awakeFromNib() {
    let flutterViewController = FlutterViewController()
    let windowFrame = self.frame
    self.contentViewController = flutterViewController
    self.title = "TongdonTV Desktop"
    self.minSize = NSSize(width: 800, height: 600)
    self.setFrame(windowFrame, display: true)

    // Frameless rounded shell: hide the native title bar and traffic lights
    // while keeping native resize, shadow and rounded window corners.
    self.styleMask.insert(.fullSizeContentView)
    self.titleVisibility = .hidden
    self.titlebarAppearsTransparent = true
    self.isMovableByWindowBackground = true
    self.backgroundColor = NSColor(
      calibratedRed: 0.047, green: 0.047, blue: 0.047, alpha: 1.0)
    self.standardWindowButton(.closeButton)?.isHidden = true
    self.standardWindowButton(.miniaturizeButton)?.isHidden = true
    self.standardWindowButton(.zoomButton)?.isHidden = true

    let channel = FlutterMethodChannel(
      name: "tongdon/window",
      binaryMessenger: flutterViewController.engine.binaryMessenger)
    channel.setMethodCallHandler { [weak self] call, result in
      guard let self = self else {
        result(nil)
        return
      }
      switch call.method {
      case "minimize":
        self.miniaturize(nil)
        result(nil)
      case "toggleMaximize":
        self.zoom(nil)
        result(nil)
      case "close":
        self.close()
        result(nil)
      case "startDrag":
        if let event = NSApp.currentEvent {
          self.performWindowDrag(with: event)
        }
        result(nil)
      case "isMaximized":
        result(self.isZoomed)
      default:
        result(FlutterMethodNotImplemented)
      }
    }
    self.windowChannel = channel

    RegisterGeneratedPlugins(registry: flutterViewController)

    super.awakeFromNib()
  }
}
