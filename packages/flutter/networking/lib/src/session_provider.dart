import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'api_client.dart';
import 'models.dart';

final tongdonClientProvider = Provider<TongdonDioClient>((ref) {
  return TongdonDioClient();
});

class SessionState {
  const SessionState({
    this.user,
    this.tokens,
    this.profiles = const [],
    this.activeProfile,
    this.registeredDevice,
    this.busy = false,
    this.errorMessage,
  });

  final UserDto? user;
  final AuthTokensDto? tokens;
  final List<ProfileDto> profiles;
  final ProfileDto? activeProfile;
  final DeviceDto? registeredDevice;
  final bool busy;
  final String? errorMessage;

  bool get isAuthenticated => tokens != null;

  SessionState copyWith({
    UserDto? user,
    AuthTokensDto? tokens,
    List<ProfileDto>? profiles,
    ProfileDto? activeProfile,
    DeviceDto? registeredDevice,
    bool? busy,
    String? errorMessage,
  }) {
    return SessionState(
      user: user ?? this.user,
      tokens: tokens ?? this.tokens,
      profiles: profiles ?? this.profiles,
      activeProfile: activeProfile ?? this.activeProfile,
      registeredDevice: registeredDevice ?? this.registeredDevice,
      busy: busy ?? this.busy,
      errorMessage: errorMessage,
    );
  }
}

class SessionController extends StateNotifier<SessionState> {
  SessionController(this._client) : super(const SessionState());

  final TongdonDioClient _client;

  Future<void> login({required String email, required String password}) async {
    state = state.copyWith(busy: true, errorMessage: null);
    try {
      final res = await _client.login(email: email, password: password);
      if (res.tokens == null || res.user == null) {
        state = state.copyWith(
          busy: false,
          errorMessage: 'MFA verification required for this account.',
        );
        return;
      }
      _client.setAccessToken(res.tokens!.accessToken);
      final profiles = await _client.listProfiles();
      state = state.copyWith(
        busy: false,
        user: res.user,
        tokens: res.tokens,
        profiles: profiles,
        activeProfile: profiles.isNotEmpty ? profiles.first : null,
      );
    } on ApiException catch (err) {
      state = state.copyWith(busy: false, errorMessage: err.message);
    }
  }

  void selectProfile(ProfileDto profile) {
    state = state.copyWith(activeProfile: profile, errorMessage: null);
  }

  Future<void> registerDevice(DeviceRegistrationDto device) async {
    state = state.copyWith(busy: true, errorMessage: null);
    try {
      final saved = await _client.registerDevice(device);
      state = state.copyWith(busy: false, registeredDevice: saved);
    } on ApiException catch (err) {
      state = state.copyWith(busy: false, errorMessage: err.message);
    }
  }

  void signOut() {
    _client.setAccessToken(null);
    state = const SessionState();
  }
}

final sessionControllerProvider =
    StateNotifierProvider<SessionController, SessionState>((ref) {
  return SessionController(ref.watch(tongdonClientProvider));
});
