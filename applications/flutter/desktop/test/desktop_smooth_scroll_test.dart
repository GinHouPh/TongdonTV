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
  testWidgets('mouse wheel glides with an ease-in-out curve instead of jumping',
      (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    await tester.sendEventToBinding(_wheel(120));
    await tester.pump();
    // The default scrollable would already be at 120 here; the smooth view
    // starts its glide from rest (ease-in).
    expect(controller.offset, lessThan(1));

    await tester.pump(const Duration(milliseconds: 40));
    final early = controller.offset;
    expect(early, greaterThan(0));
    expect(early, lessThan(42), reason: 'ease-in should start slowly');

    await tester.pump(const Duration(milliseconds: 40));
    final middle = controller.offset;
    expect(middle, greaterThan(early));
    expect(middle, greaterThan(45));

    await tester.pumpAndSettle();
    expect(controller.offset, closeTo(120, 0.01));
  });

  testWidgets('successive wheel ticks accumulate into one glide',
      (tester) async {
    final controller = ScrollController();
    addTearDown(controller.dispose);
    await _pumpView(tester, controller: controller);

    await tester.sendEventToBinding(_wheel(100));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 40));
    final partial = controller.offset;
    expect(partial, greaterThan(0));
    expect(partial, lessThan(100));

    // A second tick while still gliding targets 200 and keeps moving.
    await tester.sendEventToBinding(_wheel(100));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 16));
    expect(controller.offset, greaterThan(partial));

    await tester.pumpAndSettle();
    expect(controller.offset, closeTo(200, 0.01));
  });

  testWidgets('wheel glide clamps at the scroll extent', (tester) async {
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
