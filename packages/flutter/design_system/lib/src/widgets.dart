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
                  Text(availabilityLabel!),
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
              ? TongdonDesignTokens.semanticDarkDanger.withValues(alpha: 0.16)
              : TongdonDesignTokens.surfaceDarkSubtle,
        ),
        child: Text(message),
      ),
    );
  }
}
