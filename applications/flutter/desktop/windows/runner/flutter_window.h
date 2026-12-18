#ifndef RUNNER_FLUTTER_WINDOW_H_
#define RUNNER_FLUTTER_WINDOW_H_

#include <flutter/dart_project.h>
#include <flutter/encodable_value.h>
#include <flutter/event_channel.h>
#include <flutter/event_sink.h>
#include <flutter/event_stream_handler_functions.h>
#include <flutter/flutter_view_controller.h>
#include <flutter/method_channel.h>
#include <flutter/method_result.h>

#include <memory>

#include "win32_window.h"

// A window that does nothing but host a Flutter view.
class FlutterWindow : public Win32Window {
 public:
  // Creates a new FlutterWindow hosting a Flutter view running |project|.
  explicit FlutterWindow(const flutter::DartProject& project);
  virtual ~FlutterWindow();

 protected:
  // Win32Window:
  bool OnCreate() override;
  void OnDestroy() override;
  LRESULT MessageHandler(HWND window, UINT const message, WPARAM const wparam,
                         LPARAM const lparam) noexcept override;

 private:
  // Identifier of the Win32 timer that drives the maximize/restore slide.
  static constexpr UINT_PTR kWindowAnimationTimerId = 0x7A4D;
  // Duration of the maximize/restore slide in milliseconds.
  static constexpr UINT kWindowAnimationDurationMs = 220;

  // The project to run.
  flutter::DartProject project_;

  // The Flutter instance hosted by this window.
  std::unique_ptr<flutter::FlutterViewController> flutter_controller_;

  // Channel backing the custom frameless title bar controls.
  std::unique_ptr<flutter::MethodChannel<flutter::EncodableValue>>
      window_channel_;

  // Event channel reporting native window state changes (maximize/restore)
  // initiated by Windows itself (snap, double-click, Win+Up).
  std::unique_ptr<flutter::EventChannel<flutter::EncodableValue>>
      state_channel_;
  std::unique_ptr<flutter::EventSink<flutter::EncodableValue>> state_sink_;
  bool last_maximized_ = false;

  // Smooth maximize/restore state: the window bounds slide from `from` to
  // `to` with an ease-out curve instead of snapping in one frame.
  bool animating_ = false;
  bool animating_to_maximized_ = false;
  // True while this window itself calls ShowWindow to enter/leave the
  // maximized state, so the WM_SYSCOMMAND animation hook ignores its own
  // state change.
  bool applying_state_ = false;
  RECT animation_from_ = {};
  RECT animation_to_ = {};
  ULONGLONG animation_started_at_ = 0;
  // Last known normal (restored) window bounds, used as the restore target.
  RECT normal_rect_ = {};
  bool has_normal_rect_ = false;
  // Method-channel result waiting for the toggleMaximize slide to finish so
  // the Flutter shell receives the final maximized state.
  std::unique_ptr<flutter::MethodResult<flutter::EncodableValue>>
      pending_toggle_result_;

  void EmitWindowState();

  // Starts a maximize/restore slide toward the opposite of the current state.
  // When `animating_` is true afterwards the slide is still running and the
  // caller must resolve its result later.
  void ToggleMaximizeAnimated();
  void StartMaximizeAnimation(const RECT& target, bool maximize);
  void StepMaximizeAnimation();
  void FinishMaximizeAnimation(bool cancelled);
  void CompletePendingToggle();
  void CaptureNormalRect();
  void SyncRestorePlacement(const RECT& rect);
  RECT MaximizedWorkArea();
};

#endif  // RUNNER_FLUTTER_WINDOW_H_
