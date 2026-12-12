import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

class TongdonMobileApp extends ConsumerWidget {
  const TongdonMobileApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp(
      title: 'TongdonTV Mobile',
      theme: TongdonTheme.dark(),
      home: const _MobileAuthShell(),
    );
  }
}

class _MobileAuthShell extends ConsumerStatefulWidget {
  const _MobileAuthShell();

  @override
  ConsumerState<_MobileAuthShell> createState() => _MobileAuthShellState();
}

class _MobileAuthShellState extends ConsumerState<_MobileAuthShell> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionControllerProvider);
    final controller = ref.read(sessionControllerProvider.notifier);

    return Scaffold(
      appBar: AppBar(title: const Text('TongdonTV Mobile')),
      body: Padding(
        padding: const EdgeInsets.all(TongdonDesignTokens.space4),
        child: session.isAuthenticated
            ? ListView(
                children: [
                  const Text('Select Profile'),
                  const SizedBox(height: TongdonDesignTokens.space2),
                  for (final profile in session.profiles)
                    ListTile(
                      title: Text(profile.displayName),
                      subtitle: Text('${profile.maturityRating}${profile.isKids ? ' · Kids' : ''}'),
                      selected: session.activeProfile?.id == profile.id,
                      onTap: () => controller.selectProfile(profile),
                    ),
                  if (session.activeProfile != null)
                    Text('Active profile: ${session.activeProfile!.displayName}'),
                  const SizedBox(height: TongdonDesignTokens.space4),
                  TongdonButton(
                    key: const Key('mobile-register-device'),
                    label: 'Register this mobile device',
                    loading: session.busy,
                    onPressed: () => controller.registerDevice(
                      const DeviceRegistrationDto(
                        fingerprint: 'mobile-device-1',
                        platform: 'android',
                        displayName: 'Mobile Phone',
                      ),
                    ),
                  ),
                  if (session.errorMessage != null) ...[
                    const SizedBox(height: TongdonDesignTokens.space3),
                    TongdonStateBanner(message: session.errorMessage!, isError: true),
                  ],
                ],
              )
            : Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    key: const Key('mobile-login-email'),
                    controller: _emailController,
                    decoration: const InputDecoration(labelText: 'Email'),
                  ),
                  const SizedBox(height: TongdonDesignTokens.space3),
                  TextField(
                    key: const Key('mobile-login-password'),
                    controller: _passwordController,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Password'),
                  ),
                  const SizedBox(height: TongdonDesignTokens.space4),
                  TongdonButton(
                    key: const Key('mobile-login-submit'),
                    label: 'Sign in',
                    loading: session.busy,
                    onPressed: () => controller.login(
                      email: _emailController.text.trim(),
                      password: _passwordController.text,
                    ),
                  ),
                  if (session.errorMessage != null) ...[
                    const SizedBox(height: TongdonDesignTokens.space3),
                    TongdonStateBanner(message: session.errorMessage!, isError: true),
                  ],
                ],
              ),
      ),
    );
  }
}
