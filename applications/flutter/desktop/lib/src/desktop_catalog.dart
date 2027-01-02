import 'package:tongdon_client_core/tongdon_client_core.dart';

export 'package:tongdon_client_core/tongdon_client_core.dart'
    show
        TongdonCatalogSource,
        TongdonHttpCatalogSource,
        StaticTongdonCatalogSource,
        tongdonCatalogSourceProvider;

/// Backward-compatible Desktop aliases over [tongdon_client_core].
typedef DesktopCatalogSource = TongdonCatalogSource;
typedef DesktopHttpCatalogSource = TongdonHttpCatalogSource;
typedef StaticDesktopCatalogSource = StaticTongdonCatalogSource;

final desktopCatalogSourceProvider = tongdonCatalogSourceProvider;
