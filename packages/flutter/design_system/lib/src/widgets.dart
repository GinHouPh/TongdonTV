import 'package:flutter/material.dart';
import 'tokens.dart';

enum RailViewState { loading, empty, error, populated }

class TongdonButton extends StatelessWidget {
  const TongdonButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.loading = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: TongdonDesignTokens.minTapTargetPx),
      child: ElevatedButton(
        onPressed: loading ? null : onPressed,
        child: Text(loading ? 'Working...' : label),
      ),
    );
  }
}

/// Key-shadow elevated surface container matching CR-010 card geometry.
class TongdonKeyCard extends StatelessWidget {
  const TongdonKeyCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(TongdonDesignTokens.cardPaddingPx),
  });

  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: TongdonDesignTokens.ink,
        borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusCards),
        border: Border.all(color: TongdonDesignTokens.edgeBorder),
        boxShadow: [
          BoxShadow(
            color: TongdonDesignTokens.pureWhite.withValues(alpha: 0.05),
            offset: const Offset(0, 1),
            blurRadius: 0,
          ),
        ],
      ),
      child: child,
    );
  }
}

/// Compact inline metadata badge pill (`#1b1c1e` Graphite fill, `6px` radius).
class TongdonBadgeTag extends StatelessWidget {
  const TongdonBadgeTag({
    super.key,
    required this.label,
    this.isAccent = false,
  });

  final String label;
  final bool isAccent;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: isAccent ? TongdonDesignTokens.emberHush : TongdonDesignTokens.graphite,
        borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusBadges),
        border: Border.all(color: TongdonDesignTokens.edgeBorder),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: isAccent ? TongdonDesignTokens.coralPulse : TongdonDesignTokens.pureWhite,
        ),
      ),
    );
  }
}

class TongdonTitleCard extends StatelessWidget {
  const TongdonTitleCard({
    super.key,
    required this.title,
    required this.subtitle,
    this.availabilityLabel,
    this.onTap,
  });

  final String title;
  final String subtitle;
  final String? availabilityLabel;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: onTap != null,
      label: title,
      child: Card(
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusMd),
          child: Padding(
            padding: const EdgeInsets.all(TongdonDesignTokens.space3),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(title, style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: TongdonDesignTokens.space1),
                Text(subtitle, style: Theme.of(context).textTheme.bodySmall),
                if (availabilityLabel != null) ...[
                  const SizedBox(height: TongdonDesignTokens.space1),
                  TongdonBadgeTag(label: availabilityLabel!),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class TongdonMediaRail<T> extends StatelessWidget {
  const TongdonMediaRail({
    super.key,
    required this.title,
    required this.state,
    required this.items,
    required this.itemBuilder,
    this.emptyMessage = 'No titles available.',
    this.errorMessage = 'Unable to load titles.',
    this.onRetry,
  });

  final String title;
  final RailViewState state;
  final List<T> items;
  final Widget Function(BuildContext context, T item) itemBuilder;
  final String emptyMessage;
  final String errorMessage;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(title, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: TongdonDesignTokens.space2),
        switch (state) {
          RailViewState.loading => const Center(child: CircularProgressIndicator()),
          RailViewState.empty => Text(emptyMessage),
          RailViewState.error => Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(errorMessage),
                if (onRetry != null)
                  TextButton(onPressed: onRetry, child: const Text('Retry')),
              ],
            ),
          RailViewState.populated => Wrap(
              spacing: TongdonDesignTokens.space3,
              runSpacing: TongdonDesignTokens.space3,
              children: items.map((item) => itemBuilder(context, item)).toList(),
            ),
        },
      ],
    );
  }
}

class TongdonStateBanner extends StatelessWidget {
  const TongdonStateBanner({
    super.key,
    required this.message,
    this.isError = false,
  });

  final String message;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(TongdonDesignTokens.space3),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusSm),
          color: isError
              ? TongdonDesignTokens.emberHush
              : TongdonDesignTokens.obsidian,
          border: Border.all(
            color: isError ? TongdonDesignTokens.coralPulse : TongdonDesignTokens.edgeBorder,
          ),
        ),
        child: Text(message),
      ),
    );
  }
}
