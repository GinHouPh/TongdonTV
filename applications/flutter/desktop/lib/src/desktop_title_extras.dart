import 'package:tongdon_client_core/tongdon_client_core.dart';

export 'package:tongdon_client_core/tongdon_client_core.dart'
    show
        TongdonCastMember,
        TongdonTitleExtras,
        TongdonTitleExtrasSource,
        TongdonTitleHierarchySource,
        TongdonHttpTitleExtrasSource,
        StaticTongdonTitleExtrasSource,
        tongdonTitleExtrasSourceProvider;

/// Backward-compatible Desktop aliases over [tongdon_client_core].
typedef DesktopCastMember = TongdonCastMember;
typedef DesktopTitleExtras = TongdonTitleExtras;
typedef DesktopTitleExtrasSource = TongdonTitleExtrasSource;
typedef DesktopTitleHierarchySource = TongdonTitleHierarchySource;
typedef DesktopHttpTitleExtrasSource = TongdonHttpTitleExtrasSource;
typedef StaticDesktopTitleExtrasSource = StaticTongdonTitleExtrasSource;

final desktopTitleExtrasSourceProvider = tongdonTitleExtrasSourceProvider;
