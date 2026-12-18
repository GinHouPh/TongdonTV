// ignore: deprecated_member_use
import 'package:flutter/gestures.dart';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tongdon_desktop/src/desktop_smooth_scroll.dart';

Future<ScrollController> _pumpView(
  WidgetTester tester, {
  ScrollController? controller,
  double contentHeight = 1200,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: Align(
          alignment: Alignment.topLeft,
          child: SizedBox(
            width: 400,
            height: 300,
            child: DesktopSmoothScrollView(
              key: const Key('smooth-scroll'),
              controller: controller,
              child: SizedBox(height: contentHeight),
            ),
          ),
        ),
      ),
    ),
  );
  return controller ??
      tester
          .widget<SingleChildScrollView>(
            find.byType(SingleChildScrollView),
          )
          .controller!;
}

PointerScrollEvent _wheel(double dy) => PointerScrollEvent(
      kind: PointerDeviceKind.mouse,
      position: const Offset(200, 150),
      scrollDelta: Offset(0, dy),
    );

void main() {
  testWidgets('mouse wheel slides with a soft ease-in and ease-out',
      (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    await tester.sendEventToBinding(_wheel(120));
    await tester.pump();
    // The default scrollable would already be at 120 here; the smooth view
    // starts its slide from rest (ease-in).
    expect(controller.offset, lessThan(1));

    await tester.pump(const Duration(milliseconds: 40));
    final early = controller.offset;
    expect(early, greaterThan(0));
    expect(early, lessThan(30), reason: 'ease-in should start slowly');

    await tester.pump(const Duration(milliseconds: 40));
    final middle = controller.offset;
    expect(middle, greaterThan(early));
    expect(middle, greaterThan(20));
    expect(middle, lessThan(100), reason: 'still sliding, not a jump');

    await tester.pump(const Duration(milliseconds: 40));
    final late = controller.offset;
    expect(late, greaterThan(middle));

    await tester.pumpAndSettle();
    expect(controller.offset, closeTo(120, 0.01));
  });

  testWidgets('successive wheel ticks slide continuously into one motion',
      (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    await tester.sendEventToBinding(_wheel(100));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 48));
    final before = controller.offset;
    expect(before, greaterThan(0));
    expect(before, lessThan(100));

    // A second tick while still sliding extends the same motion: the slide
    // keeps moving forward with no stall or jump back.
    await tester.sendEventToBinding(_wheel(100));
    await tester.pump();
    final afterTick = controller.offset;
    expect(afterTick, greaterThanOrEqualTo(before));

    await tester.pump(const Duration(milliseconds: 16));
    final after = controller.offset;
    expect(after, greaterThan(afterTick));

    await tester.pump(const Duration(milliseconds: 48));
    expect(controller.offset, greaterThan(after));

    await tester.pumpAndSettle();
    expect(controller.offset, closeTo(200, 0.01));
  });

  testWidgets('rapid wheel ticks stay monotonic and settle at the total',
      (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    var previous = controller.offset;
    for (var i = 0; i < 4; i++) {
      await tester.sendEventToBinding(_wheel(100));
      await tester.pump(const Duration(milliseconds: 24));
      expect(controller.offset, greaterThanOrEqualTo(previous));
      expect(controller.offset, lessThanOrEqualTo(100.0 * (i + 1)));
      previous = controller.offset;
    }
    await tester.pumpAndSettle();
    expect(controller.offset, closeTo(400, 0.01));
  });

  testWidgets('wheel slide clamps at the scroll extent', (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    await tester.sendEventToBinding(_wheel(5000));
    await tester.pumpAndSettle();
    expect(controller.offset, controller.position.maxScrollExtent);
    expect(controller.offset, 900);

    // Scrolling past the end again is a no-op and does not throw.
    await tester.sendEventToBinding(_wheel(240));
    await tester.pumpAndSettle();
    expect(controller.offset, controller.position.maxScrollExtent);
  });

  testWidgets('scroll view works without an external controller',
      (tester) async {
    final controller = await _pumpView(tester);

    await tester.sendEventToBinding(_wheel(150));
    await tester.pumpAndSettle();
    expect(controller.offset, closeTo(150, 0.01));
  });

  testWidgets('pointer press stops an in-flight slide', (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    await tester.sendEventToBinding(_wheel(400));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 48));
    final mid = controller.offset;
    expect(mid, greaterThan(0));
    expect(mid, lessThan(400));

    final gesture = await tester.startGesture(const Offset(200, 150));
    await tester.pump(const Duration(milliseconds: 240));
    final stopped = controller.offset;
    expect((stopped - mid).abs(), lessThan(1));
    await gesture.up();
    await tester.pumpAndSettle();
  });

  testWidgets('touch/drag scrolling still moves the view', (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    await tester.drag(
        find.byKey(const Key('smooth-scroll')), const Offset(0, -120));
    await tester.pumpAndSettle();
    expect(controller.offset, greaterThan(0));
  });
}
