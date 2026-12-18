#include "flutter_window.h"

#include <flutter/standard_method_codec.h>
#include <timeapi.h>

#include <cmath>
#include <optional>

#include "flutter/generated_plugin_registrant.h"

namespace {

double EaseOutCubic(double t) {
  const double u = 1.0 - t;
  return 1.0 - u * u * u;
}

LONG LerpCoordinate(LONG from, LONG to, double t) {
  return from + static_cast<LONG>(std::lround((to - from) * t));
}

}  // namespace

FlutterWindow::FlutterWindow(const flutter::DartProject& project)
    : project_(project) {}

FlutterWindow::~FlutterWindow() {}

bool FlutterWindow::OnCreate() {
  if (!Win32Window::OnCreate()) {
    return false;
  }

  RECT frame = GetClientArea();

  // The size here must match the window dimensions to avoid unnecessary surface
  // creation / destruction in the startup path.
  flutter_controller_ = std::make_unique<flutter::FlutterViewController>(
      frame.right - frame.left, frame.bottom - frame.top, project_);
  // Ensure that basic setup of the controller was successful.
  if (!flutter_controller_->engine() || !flutter_controller_->view()) {
    return false;
  }
  RegisterPlugins(flutter_controller_->engine());
  SetChildContent(flutter_controller_->view()->GetNativeWindow());

  window_channel_ =
      std::make_unique<flutter::MethodChannel<flutter::EncodableValue>>(
          flutter_controller_->engine()->messenger(), "tongdon/window",
          &flutter::StandardMethodCodec::GetInstance());
  window_channel_->SetMethodCallHandler(
      [this](const flutter::MethodCall<flutter::EncodableValue>& call,
             std::unique_ptr<flutter::MethodResult<flutter::EncodableValue>>
                 result) {
        HWND hwnd = GetHandle();
        if (!hwnd) {
          result->Success();
          return;
        }
        const std::string& method = call.method_name();
        if (method == "minimize") {
          if (animating_) {
            FinishMaximizeAnimation(true);
          }
          ShowWindow(hwnd, SW_MINIMIZE);
          result->Success();
        } else if (method == "toggleMaximize") {
          if (pending_toggle_result_) {
            pending_toggle_result_->Success(
                flutter::EncodableValue(IsZoomed(hwnd) != 0));
            pending_toggle_result_.reset();
          }
          if (animating_) {
            // Complete the slide in flight so the new toggle starts from a
            // settled window instead of stacking animations.
            FinishMaximizeAnimation(false);
          }
          ToggleMaximizeAnimated();
          if (animating_) {
            // Resolve once the slide finishes so the Flutter shell (which
            // reads isMaximized right after) sees the final state.
            pending_toggle_result_ = std::move(result);
          } else {
            result->Success(flutter::EncodableValue(IsZoomed(hwnd) != 0));
          }
        } else if (method == "close") {
          PostMessage(hwnd, WM_CLOSE, 0, 0);
          result->Success();
        } else if (method == "startDrag") {
          ReleaseCapture();
          SendMessage(hwnd, WM_NCLBUTTONDOWN, HTCAPTION, 0);
          result->Success();
        } else if (method == "isMaximized") {
          result->Success(flutter::EncodableValue(IsZoomed(hwnd) != 0));
        } else {
          result->NotImplemented();
        }
      });

  state_channel_ =
      std::make_unique<flutter::EventChannel<flutter::EncodableValue>>(
          flutter_controller_->engine()->messenger(), "tongdon/window/state",
          &flutter::StandardMethodCodec::GetInstance());
  state_channel_->SetStreamHandler(
      std::make_unique<
          flutter::StreamHandlerFunctions<flutter::EncodableValue>>(
          [this](const flutter::EncodableValue* arguments,
                 std::unique_ptr<flutter::EventSink<flutter::EncodableValue>>&&
                     events)
              -> std::unique_ptr<
                  flutter::StreamHandlerError<flutter::EncodableValue>> {
            state_sink_ = std::move(events);
            last_maximized_ = IsZoomed(GetHandle()) != 0;
            EmitWindowState();
            return nullptr;
          },
          [this](const flutter::EncodableValue* arguments)
              -> std::unique_ptr<
                  flutter::StreamHandlerError<flutter::EncodableValue>> {
            state_sink_ = nullptr;
            return nullptr;
          }));

  flutter_controller_->engine()->SetNextFrameCallback([&]() {
    this->Show();
  });

  // Flutter can complete the first frame before the "show window" callback is
  // registered. The following call ensures a frame is pending to ensure the
  // window is shown. It is a no-op if the first frame hasn't completed yet.
  flutter_controller_->ForceRedraw();

  return true;
}

void FlutterWindow::EmitWindowState() {
  if (!state_sink_) {
    return;
  }
  flutter::EncodableMap event;
  event[flutter::EncodableValue("maximized")] =
      flutter::EncodableValue(last_maximized_);
  state_sink_->Success(flutter::EncodableValue(event));
}

void FlutterWindow::OnDestroy() {
  if (animating_) {
    animating_ = false;
    HWND hwnd = GetHandle();
    if (hwnd != nullptr) {
      KillTimer(hwnd, kWindowAnimationTimerId);
    }
    timeEndPeriod(1);
  }
  if (pending_toggle_result_) {
    pending_toggle_result_->Success(flutter::EncodableValue(false));
    pending_toggle_result_.reset();
  }
  if (state_channel_) {
    state_channel_->SetStreamHandler(nullptr);
  }
  state_channel_ = nullptr;
  state_sink_ = nullptr;
  window_channel_ = nullptr;
  if (flutter_controller_) {
    flutter_controller_ = nullptr;
  }

  Win32Window::OnDestroy();
}

void FlutterWindow::CaptureNormalRect() {
  HWND hwnd = GetHandle();
  if (!hwnd || IsZoomed(hwnd) || IsIconic(hwnd)) {
    return;
  }
  RECT rect;
  if (GetWindowRect(hwnd, &rect)) {
    normal_rect_ = rect;
    has_normal_rect_ = true;
  }
}

void FlutterWindow::SyncRestorePlacement(const RECT& rect) {
  HWND hwnd = GetHandle();
  if (!hwnd || IsZoomed(hwnd) || IsIconic(hwnd)) {
    return;
  }
  WINDOWPLACEMENT placement{};
  placement.length = sizeof(WINDOWPLACEMENT);
  if (GetWindowPlacement(hwnd, &placement)) {
    placement.showCmd = SW_NORMAL;
    placement.rcNormalPosition = rect;
    SetWindowPlacement(hwnd, &placement);
  }
}

RECT FlutterWindow::MaximizedWorkArea() {
  HWND hwnd = GetHandle();
  RECT rect{};
  HMONITOR monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
  MONITORINFO monitor_info{};
  monitor_info.cbSize = sizeof(MONITORINFO);
  if (GetMonitorInfo(monitor, &monitor_info)) {
    return monitor_info.rcWork;
  }
  GetWindowRect(hwnd, &rect);
  return rect;
}

void FlutterWindow::ToggleMaximizeAnimated() {
  HWND hwnd = GetHandle();
  if (!hwnd) {
    return;
  }
  const bool zoomed = IsZoomed(hwnd) != 0;
  const bool maximize = !zoomed;
  RECT target{};
  if (maximize) {
    CaptureNormalRect();
    target = MaximizedWorkArea();
  } else {
    if (!has_normal_rect_) {
      WINDOWPLACEMENT placement{};
      placement.length = sizeof(WINDOWPLACEMENT);
      if (GetWindowPlacement(hwnd, &placement)) {
        normal_rect_ = placement.rcNormalPosition;
        has_normal_rect_ = true;
      }
    }
    const bool valid = has_normal_rect_ &&
                       normal_rect_.right > normal_rect_.left &&
                       normal_rect_.bottom > normal_rect_.top;
    if (!valid || IsIconic(hwnd)) {
      // No usable restore bounds (or minimized): let Windows handle it.
      applying_state_ = true;
      ShowWindow(hwnd, maximize ? SW_MAXIMIZE : SW_RESTORE);
      applying_state_ = false;
      return;
    }
    target = normal_rect_;
  }
  StartMaximizeAnimation(target, maximize);
}

void FlutterWindow::StartMaximizeAnimation(const RECT& target, bool maximize) {
  HWND hwnd = GetHandle();
  if (!hwnd) {
    return;
  }
  RECT current;
  if (!GetWindowRect(hwnd, &current)) {
    return;
  }
  animation_from_ = current;
  animation_to_ = target;
  animating_to_maximized_ = maximize;
  animation_started_at_ = GetTickCount64();
  animating_ = true;
  if (!maximize) {
    // Leave the maximized state immediately without moving the window (the
    // restore position is set to the current bounds), then slide the frame
    // down to the saved restore bounds.
    WINDOWPLACEMENT placement{};
    placement.length = sizeof(WINDOWPLACEMENT);
    if (GetWindowPlacement(hwnd, &placement)) {
      placement.showCmd = SW_NORMAL;
      placement.rcNormalPosition = current;
      SetWindowPlacement(hwnd, &placement);
    }
  }
  // 1 ms timer resolution keeps the 220 ms slide at frame rate.
  timeBeginPeriod(1);
  SetTimer(hwnd, kWindowAnimationTimerId, 8, nullptr);
}

void FlutterWindow::StepMaximizeAnimation() {
  if (!animating_) {
    return;
  }
  HWND hwnd = GetHandle();
  if (!hwnd) {
    FinishMaximizeAnimation(true);
    return;
  }
  const double elapsed_ms =
      static_cast<double>(GetTickCount64() - animation_started_at_);
  double t =
      elapsed_ms / static_cast<double>(kWindowAnimationDurationMs);
  if (t >= 1.0) {
    FinishMaximizeAnimation(false);
    return;
  }
  if (t < 0.0) {
    t = 0.0;
  }
  const double eased = EaseOutCubic(t);
  const int left =
      LerpCoordinate(animation_from_.left, animation_to_.left, eased);
  const int top = LerpCoordinate(animation_from_.top, animation_to_.top, eased);
  const int right =
      LerpCoordinate(animation_from_.right, animation_to_.right, eased);
  const int bottom =
      LerpCoordinate(animation_from_.bottom, animation_to_.bottom, eased);
  SetWindowPos(hwnd, nullptr, left, top, right - left, bottom - top,
               SWP_NOZORDER | SWP_NOACTIVATE);
}

void FlutterWindow::FinishMaximizeAnimation(bool cancelled) {
  if (!animating_) {
    return;
  }
  HWND hwnd = GetHandle();
  animating_ = false;
  timeEndPeriod(1);
  if (hwnd) {
    KillTimer(hwnd, kWindowAnimationTimerId);
  }
  if (!hwnd) {
    CompletePendingToggle();
    return;
  }
  const bool maximize = animating_to_maximized_;
  if (!cancelled) {
    if (maximize) {
      // The frame already matches the work area, so entering the maximized
      // state is a no-op visually while giving Windows the real zoomed state
      // (snap, Win+Down, taskbar menu).
      applying_state_ = true;
      ShowWindow(hwnd, SW_MAXIMIZE);
      applying_state_ = false;
    } else {
      SetWindowPos(hwnd, nullptr, animation_to_.left, animation_to_.top,
                   animation_to_.right - animation_to_.left,
                   animation_to_.bottom - animation_to_.top,
                   SWP_NOZORDER | SWP_NOACTIVATE);
      normal_rect_ = animation_to_;
      has_normal_rect_ = true;
      SyncRestorePlacement(normal_rect_);
    }
  } else if (!IsZoomed(hwnd) && !IsIconic(hwnd)) {
    // Interrupted (e.g. user dragged the window mid-slide): keep the current
    // bounds as the restore position.
    CaptureNormalRect();
    SyncRestorePlacement(normal_rect_);
  }
  const bool maximized = IsZoomed(hwnd) != 0;
  if (maximized != last_maximized_) {
    last_maximized_ = maximized;
    EmitWindowState();
  }
  CompletePendingToggle();
}

void FlutterWindow::CompletePendingToggle() {
  if (!pending_toggle_result_) {
    return;
  }
  HWND hwnd = GetHandle();
  pending_toggle_result_->Success(
      flutter::EncodableValue(hwnd != nullptr && IsZoomed(hwnd) != 0));
  pending_toggle_result_.reset();
}

LRESULT
FlutterWindow::MessageHandler(HWND hwnd, UINT const message,
                              WPARAM const wparam,
                              LPARAM const lparam) noexcept {
  if (message == WM_TIMER && wparam == kWindowAnimationTimerId) {
    StepMaximizeAnimation();
    return 0;
  }

  // Give Flutter, including plugins, an opportunity to handle window messages.
  if (flutter_controller_) {
    std::optional<LRESULT> result =
        flutter_controller_->HandleTopLevelWindowProc(hwnd, message, wparam,
                                                      lparam);
    if (result) {
      return *result;
    }
  }

  // Smooth maximize/restore for OS-initiated requests too (double-click on
  // the custom caption, Win+Up/Win+Down, taskbar menu).
  if (message == WM_SYSCOMMAND && !applying_state_) {
    const UINT command = static_cast<UINT>(wparam) & 0xFFF0;
    const bool zoomed = IsZoomed(hwnd) != 0;
    if (!IsIconic(hwnd) &&
        ((command == SC_MAXIMIZE && !zoomed) ||
         (command == SC_RESTORE && zoomed))) {
      if (animating_) {
        FinishMaximizeAnimation(false);
      }
      ToggleMaximizeAnimated();
      return 0;
    }
  }

  // A manual move/resize takes over from an in-flight slide.
  if (message == WM_ENTERSIZEMOVE && animating_) {
    FinishMaximizeAnimation(true);
  }

  switch (message) {
    case WM_FONTCHANGE:
      flutter_controller_->engine()->ReloadSystemFonts();
      break;
  }

  const LRESULT result =
      Win32Window::MessageHandler(hwnd, message, wparam, lparam);

  // Keep the Flutter shell in sync when Windows maximizes or restores the
  // window (double-click caption, Win+Up, snap, taskbar menu) and remember the
  // restored bounds for the next animated restore.
  if (message == WM_SIZE) {
    if (animating_) {
      if (IsIconic(hwnd)) {
        FinishMaximizeAnimation(true);
      }
    } else if (!IsZoomed(hwnd) && !IsIconic(hwnd)) {
      CaptureNormalRect();
    }
    const bool maximized = IsZoomed(hwnd) != 0;
    if (maximized != last_maximized_) {
      last_maximized_ = maximized;
      EmitWindowState();
    }
  } else if (message == WM_EXITSIZEMOVE && !animating_ && !IsZoomed(hwnd) &&
             !IsIconic(hwnd)) {
    CaptureNormalRect();
    if (has_normal_rect_) {
      SyncRestorePlacement(normal_rect_);
    }
  }

  return result;
}
