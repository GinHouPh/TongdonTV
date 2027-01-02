// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:tongdon_client_core/tongdon_client_core.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Mobile-adapted Auth & Entry screen inspired by Desktop's login showcase.
///
/// Uses a stacked, scrollable dark canvas (safe for phone widths and 2.0x text
/// scaling) instead of Desktop's wide split layout, with optional featured
/// catalog chips and a Sign In / Create Account toggle.
class MobileAuthScreen extends StatefulWidget {
  const MobileAuthScreen({
    super.key,
    required this.appName,
    required this.emailController,
    required this.passwordController,
    required this.busy,
    required this.onLogin,
    required this.onRegister,
    this.errorMessage,
    this.deepLinkGuardMessage,
    this.featuredTitles = const [],
    this.artworkBySlug = const {},
  });

  final String appName;
  final TextEditingController emailController;
  final TextEditingController passwordController;
  final bool busy;
  final VoidCallback onLogin;
  final ValueChanged<String> onRegister;
  final String? errorMessage;
  final String? deepLinkGuardMessage;
  final List<TitleSummaryDto> featuredTitles;
  final Map<String, TongdonArtwork> artworkBySlug;

  @override
  State<MobileAuthScreen> createState() => _MobileAuthScreenState();
}

class _MobileAuthScreenState extends State<MobileAuthScreen> {
  final _displayNameController = TextEditingController();
  bool _registerMode = false;
  int _featuredIndex = 0;

  @override
  void dispose() {
    _displayNameController.dispose();
    super.dispose();
  }

  TitleSummaryDto? get _activeFeatured {
    if (widget.featuredTitles.isEmpty) return null;
    return widget.featuredTitles[_featuredIndex % widget.featuredTitles.length];
  }

  String? _backdropFor(TitleSummaryDto? title) {
    if (title == null) return null;
    return widget.artworkBySlug[title.slug.trim().toLowerCase()]?.backdrop;
  }

  @override
  Widget build(BuildContext context) {
    final featured = _activeFeatured;
    final backdrop = _backdropFor(featured);

    return Scaffold(
      appBar: AppBar(title: Text(widget.appName)),
      body: Stack(
        fit: StackFit.expand,
        children: [
          if (backdrop != null && backdrop.isNotEmpty)
            Positioned.fill(
              child: Opacity(
                opacity: 0.22,
                child: CachedMediaImage(backdrop, fit: BoxFit.cover),
              ),
            ),
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  TongdonDesignTokens.ink.withValues(alpha: 0.72),
                  TongdonDesignTokens.ink.withValues(alpha: 0.96),
                ],
              ),
            ),
          ),
          SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(TongdonDesignTokens.space4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (widget.deepLinkGuardMessage != null) ...[
                    TongdonStateBanner(
                      key: const Key('mobile-deeplink-guard-banner'),
                      message: widget.deepLinkGuardMessage!,
                    ),
                    const SizedBox(height: TongdonDesignTokens.space3),
                  ],
                  if (featured != null) ...[
                    _FeaturedShowcaseCard(
                      title: featured,
                      count: widget.featuredTitles.length,
                      index: _featuredIndex % widget.featuredTitles.length,
                      onNext: widget.featuredTitles.length > 1
                          ? () => setState(() {
                                _featuredIndex = (_featuredIndex + 1) %
                                    widget.featuredTitles.length;
                              })
                          : null,
                    ),
                    const SizedBox(height: TongdonDesignTokens.space4),
                  ],
                  Wrap(
                    spacing: TongdonDesignTokens.space2,
                    runSpacing: TongdonDesignTokens.space2,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      ChoiceChip(
                        key: const Key('mobile-auth-mode-signin'),
                        label: const Text('Sign In'),
                        selected: !_registerMode,
                        onSelected: (_) =>
                            setState(() => _registerMode = false),
                      ),
                      ChoiceChip(
                        key: const Key('mobile-auth-mode-register'),
                        label: const Text('Create Account'),
                        selected: _registerMode,
                        onSelected: (_) => setState(() => _registerMode = true),
                      ),
                    ],
                  ),
                  const SizedBox(height: TongdonDesignTokens.space3),
                  if (_registerMode) ...[
                    Semantics(
                      textField: true,
                      label: 'Display name',
                      child: TextField(
                        key: const Key('mobile-register-name'),
                        controller: _displayNameController,
                        textInputAction: TextInputAction.next,
                        decoration:
                            const InputDecoration(labelText: 'Display name'),
                      ),
                    ),
                    const SizedBox(height: TongdonDesignTokens.space3),
                  ],
                  Semantics(
                    textField: true,
                    label: 'Email address',
                    child: TextField(
                      key: const Key('mobile-login-email'),
                      controller: widget.emailController,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(labelText: 'Email'),
                    ),
                  ),
                  const SizedBox(height: TongdonDesignTokens.space3),
                  Semantics(
                    textField: true,
                    label: 'Password',
                    child: TextField(
                      key: const Key('mobile-login-password'),
                      controller: widget.passwordController,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Password'),
                    ),
                  ),
                  const SizedBox(height: TongdonDesignTokens.space4),
                  Semantics(
                    button: true,
                    label: _registerMode
                        ? 'Create TongdonTV account'
                        : 'Sign in to TongdonTV',
                    excludeSemantics: true,
                    child: TongdonButton(
                      key: const Key('mobile-login-submit'),
                      label: _registerMode ? 'Create account' : 'Sign in',
                      loading: widget.busy,
                      onPressed: _registerMode
                          ? () => widget
                              .onRegister(_displayNameController.text.trim())
                          : widget.onLogin,
                    ),
                  ),
                  if (widget.errorMessage != null) ...[
                    const SizedBox(height: TongdonDesignTokens.space3),
                    TongdonStateBanner(
                      message: widget.errorMessage!,
                      isError: true,
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _FeaturedShowcaseCard extends StatelessWidget {
  const _FeaturedShowcaseCard({
    required this.title,
    required this.count,
    required this.index,
    this.onNext,
  });

  final TitleSummaryDto title;
  final int count;
  final int index;
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('mobile-auth-showcase'),
      padding: const EdgeInsets.all(TongdonDesignTokens.space3),
      decoration: BoxDecoration(
        color: TongdonDesignTokens.surfaceDarkCanvas.withValues(alpha: 0.78),
        borderRadius: BorderRadius.circular(TongdonDesignTokens.radiusSharp),
        border: Border.all(color: TongdonDesignTokens.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: TongdonDesignTokens.space2,
            runSpacing: TongdonDesignTokens.space1,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              const TongdonBadgeTag(label: 'NOW FEATURED'),
              Text(
                '${index + 1}/$count',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
          const SizedBox(height: TongdonDesignTokens.space2),
          Text(
            title.title,
            style: Theme.of(context).textTheme.titleMedium,
          ),
          if (title.synopsis != null && title.synopsis!.trim().isNotEmpty) ...[
            const SizedBox(height: TongdonDesignTokens.space1),
            Text(
              title.synopsis!,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ],
          if (onNext != null)
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                key: const Key('mobile-auth-showcase-next'),
                onPressed: onNext,
                child: const Text('Next'),
              ),
            ),
        ],
      ),
    );
  }
}
