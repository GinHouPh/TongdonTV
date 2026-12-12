import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tongdon_design_system/tongdon_design_system.dart';
import 'package:tongdon_networking/tongdon_networking.dart';

/// Root Flutter desktop application shell for Windows and macOS targets.
class TongdonDesktopApp extends ConsumerWidget {
  const TongdonDesktopApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp(
      title: 'TongdonTV Desktop',
      theme: TongdonTheme.dark(),
      home: const _DesktopShell(),
    );
  }
}

class _DesktopShell extends ConsumerStatefulWidget {
  const _DesktopShell();

  @override
  ConsumerState<_DesktopShell> createState() => _DesktopShellState();
}

class _DesktopShellState extends ConsumerState<_DesktopShell> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _searchController = TextEditingController();
  final _searchFocusNode = FocusNode();
  int _selectedIndex = 0;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _searchController.dispose();
    _searchFocusNode.dispose();
    super.dispose();
  }

  void _openSearch() {
    setState(() {
      _selectedIndex = 1;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _searchFocusNode.requestFocus();
      }
    });
  }

  void _selectDestination(int index) {
    setState(() {
      _selectedIndex = index;
    });
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionControllerProvider);
    final controller = ref.read(sessionControllerProvider.notifier);

    return CallbackShortcuts(
      bindings: <ShortcutActivator, VoidCallback>{
        const SingleActivator(LogicalKeyboardKey.keyK, control: true): _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit1, control: true): () => _selectDestination(0),
        const SingleActivator(LogicalKeyboardKey.digit2, control: true): _openSearch,
        const SingleActivator(LogicalKeyboardKey.digit3, control: true): () => _selectDestination(2),
      },
      child: Focus(
        autofocus: true,
        child: Scaffold(
          appBar: AppBar(
            title: const Text('TongdonTV Desktop'),
            actions: [
              if (session.isAuthenticated)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: TongdonDesignTokens.space4),
                  child: Center(
                    child: Text(
                      'Ctrl+K Search',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ),
                ),
            ],
          ),
          body: session.isAuthenticated
              ? Row(
                  children: [
                    NavigationRail(
                      selectedIndex: _selectedIndex,
                      onDestinationSelected: (index) {
                        if (index == 1) {
                          _openSearch();
                        } else {
                          _selectDestination(index);
                        }
                      },
                      labelType: NavigationRailLabelType.all,
                      destinations: const [
                        NavigationRailDestination(
                          icon: Icon(Icons.home_outlined),
                          selectedIcon: Icon(Icons.home),
                          label: Text('Home'),
                        ),
                        NavigationRailDestination(
                          icon: Icon(Icons.search_outlined),
                          selectedIcon: Icon(Icons.search),
                          label: Text('Search'),
                        ),
                        NavigationRailDestination(
                          icon: Icon(Icons.devices_outlined),
                          selectedIcon: Icon(Icons.devices),
                          label: Text('Devices'),
                        ),
                      ],
                    ),
                    const VerticalDivider(width: 1),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.all(TongdonDesignTokens.space5),
                        child: _buildAuthenticatedView(session, controller),
                      ),
                    ),
                  ],
                )
              : Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 420),
                    child: Padding(
                      padding: const EdgeInsets.all(TongdonDesignTokens.space5),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            'Sign in to TongdonTV Desktop',
                            style: Theme.of(context).textTheme.headlineSmall,
                          ),
                          const SizedBox(height: TongdonDesignTokens.space4),
                          TextField(
                            key: const Key('desktop-login-email'),
                            controller: _emailController,
                            decoration: const InputDecoration(labelText: 'Email'),
                          ),
                          const SizedBox(height: TongdonDesignTokens.space3),
                          TextField(
                            key: const Key('desktop-login-password'),
                            controller: _passwordController,
                            obscureText: true,
                            decoration: const InputDecoration(labelText: 'Password'),
                          ),
                          const SizedBox(height: TongdonDesignTokens.space4),
                          TongdonButton(
                            key: const Key('desktop-login-submit'),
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
                  ),
                ),
        ),
      ),
    );
  }

  Widget _buildAuthenticatedView(SessionState session, SessionController controller) {
    if (_selectedIndex == 1) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Search Catalog', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: TongdonDesignTokens.space3),
          TextField(
            key: const Key('desktop-search-input'),
            controller: _searchController,
            focusNode: _searchFocusNode,
            decoration: const InputDecoration(
              labelText: 'Search movies and series (Ctrl+K)',
              prefixIcon: Icon(Icons.search),
            ),
          ),
          const SizedBox(height: TongdonDesignTokens.space4),
          const TongdonStateBanner(
            message: 'Press Ctrl+1 for Home, Ctrl+2 or Ctrl+K for Search, Ctrl+3 for Devices.',
          ),
        ],
      );
    }

    if (_selectedIndex == 2) {
      return ListView(
        children: [
          Text('Registered Devices', style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: TongdonDesignTokens.space3),
          if (session.registeredDevice != null)
            ListTile(
              leading: const Icon(Icons.desktop_windows),
              title: Text(session.registeredDevice!.displayName ?? session.registeredDevice!.fingerprint),
              subtitle: Text(
                '${session.registeredDevice!.platform} · ${session.registeredDevice!.fingerprint}',
              ),
            )
          else
            const TongdonStateBanner(message: 'No desktop device registered in this session yet.'),
          const SizedBox(height: TongdonDesignTokens.space4),
          Align(
            alignment: Alignment.centerLeft,
            child: TongdonButton(
              key: const Key('desktop-register-device'),
              label: 'Register workstation',
              loading: session.busy,
              onPressed: () => controller.registerDevice(
                const DeviceRegistrationDto(
                  fingerprint: 'desktop-win-1',
                  platform: 'windows',
                  displayName: 'Workstation',
                ),
              ),
            ),
          ),
        ],
      );
    }

    return ListView(
      children: [
        Text('Profiles', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: TongdonDesignTokens.space3),
        for (final profile in session.profiles)
          ListTile(
            title: Text(profile.displayName),
            subtitle: Text('${profile.maturityRating}${profile.isKids ? ' · Kids' : ''}'),
            selected: session.activeProfile?.id == profile.id,
            onTap: () => controller.selectProfile(profile),
          ),
        if (session.activeProfile != null) ...[
          const SizedBox(height: TongdonDesignTokens.space2),
          Text('Active profile rating: ${session.activeProfile!.maturityRating}'),
        ],
        const SizedBox(height: TongdonDesignTokens.space4),
        if (session.registeredDevice != null)
          Padding(
            padding: const EdgeInsets.only(bottom: TongdonDesignTokens.space3),
            child: Text(
              'Registered device: ${session.registeredDevice!.displayName ?? session.registeredDevice!.fingerprint}',
            ),
          ),
        Align(
          alignment: Alignment.centerLeft,
          child: TongdonButton(
            key: const Key('desktop-register-device'),
            label: 'Register workstation',
            loading: session.busy,
            onPressed: () => controller.registerDevice(
              const DeviceRegistrationDto(
                fingerprint: 'desktop-win-1',
                platform: 'windows',
                displayName: 'Workstation',
              ),
            ),
          ),
        ),
        if (session.errorMessage != null) ...[
          const SizedBox(height: TongdonDesignTokens.space3),
          TongdonStateBanner(message: session.errorMessage!, isError: true),
        ],
      ],
    );
  }
}
