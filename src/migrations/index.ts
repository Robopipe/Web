import * as migration_20260728_102633_initial from './20260728_102633_initial';
import * as migration_20260730_112326_ai_blog_generation from './20260730_112326_ai_blog_generation';
import * as migration_20260827_110245_add_contact_booking from './20260827_110245_add_contact_booking';
import * as migration_20261110_180954_seo_geo from './20261110_180954_seo_geo';
import * as migration_20261110_212327_seo_geo_stage2 from './20261110_212327_seo_geo_stage2';
import * as migration_20261111_111049_feature_grid_link from './20261111_111049_feature_grid_link';
import * as migration_20261111_121632_case_study_metric_listing from './20261111_121632_case_study_metric_listing';
import * as migration_20261111_135405_case_study_metric_drop_listing from './20261111_135405_case_study_metric_drop_listing';
import * as migration_20261111_151806_hero_video_localized from './20261111_151806_hero_video_localized';
import * as migration_20261111_164405_industry_card_image_localized from './20261111_164405_industry_card_image_localized';
import * as migration_20261111_181546_site_settings_measurement from './20261111_181546_site_settings_measurement';
import * as migration_20261111_213459_service_video from './20261111_213459_service_video';
import * as migration_20261111_220539_leads_attribution from './20261111_220539_leads_attribution';
import * as migration_20261112_071955_ads_export_credentials from './20261112_071955_ads_export_credentials';
import * as migration_20261112_084552_hero_mobile_video from './20261112_084552_hero_mobile_video';
import * as migration_20261112_194530_indexnow_key from './20261112_194530_indexnow_key';
import * as migration_20261113_081752_closed_customer from './20261113_081752_closed_customer';
import * as migration_20261113_090651_closed_value from './20261113_090651_closed_value';
import * as migration_20261120_085941_lead_source from './20261120_085941_lead_source';
import * as migration_20261130_104219_two_variants_catalogue from './20261130_104219_two_variants_catalogue';
import * as migration_20261130_122333_catalogue_conversion from './20261130_122333_catalogue_conversion';
import * as migration_20261209_052430_header_submenu from './20261209_052430_header_submenu';
import * as migration_20261209_151204_header_submenu_industries from './20261209_151204_header_submenu_industries';
import * as migration_20261210_090023_cenik_vision_links from './20261210_090023_cenik_vision_links';
import * as migration_20261210_130813_vision_text_media from './20261210_130813_vision_text_media';
import * as migration_20261210_142059_vision_diagram_mobile from './20261210_142059_vision_diagram_mobile';
import * as migration_20261210_181738_industry_section_link from './20261210_181738_industry_section_link';
import * as migration_20261211_132422_hero_locale_image from './20261211_132422_hero_locale_image';
import * as migration_20261211_152051_case_study_sections from './20261211_152051_case_study_sections';
import * as migration_20261211_190000_header_submenu_data from './20261211_190000_header_submenu_data';
import * as migration_20261213_232701_content_migrations from './20261213_232701_content_migrations';
import * as migration_20261216_132704_plan_comparison_addon from './20261216_132704_plan_comparison_addon';
import * as migration_20261222_113418_payload_3_97 from './20261222_113418_payload_3_97';
import * as migration_20261222_122353_media_objectkey from './20261222_122353_media_objectkey';
import * as migration_20261222_185508_video_embed_localized from './20261222_185508_video_embed_localized';

export const migrations = [
  {
    up: migration_20260728_102633_initial.up,
    down: migration_20260728_102633_initial.down,
    name: '20260728_102633_initial',
  },
  {
    up: migration_20260730_112326_ai_blog_generation.up,
    down: migration_20260730_112326_ai_blog_generation.down,
    name: '20260730_112326_ai_blog_generation',
  },
  {
    up: migration_20260827_110245_add_contact_booking.up,
    down: migration_20260827_110245_add_contact_booking.down,
    name: '20260827_110245_add_contact_booking',
  },
  {
    up: migration_20261110_180954_seo_geo.up,
    down: migration_20261110_180954_seo_geo.down,
    name: '20261110_180954_seo_geo',
  },
  {
    up: migration_20261110_212327_seo_geo_stage2.up,
    down: migration_20261110_212327_seo_geo_stage2.down,
    name: '20261110_212327_seo_geo_stage2',
  },
  {
    up: migration_20261111_111049_feature_grid_link.up,
    down: migration_20261111_111049_feature_grid_link.down,
    name: '20261111_111049_feature_grid_link',
  },
  {
    up: migration_20261111_121632_case_study_metric_listing.up,
    down: migration_20261111_121632_case_study_metric_listing.down,
    name: '20261111_121632_case_study_metric_listing',
  },
  {
    up: migration_20261111_135405_case_study_metric_drop_listing.up,
    down: migration_20261111_135405_case_study_metric_drop_listing.down,
    name: '20261111_135405_case_study_metric_drop_listing',
  },
  {
    up: migration_20261111_151806_hero_video_localized.up,
    down: migration_20261111_151806_hero_video_localized.down,
    name: '20261111_151806_hero_video_localized',
  },
  {
    up: migration_20261111_164405_industry_card_image_localized.up,
    down: migration_20261111_164405_industry_card_image_localized.down,
    name: '20261111_164405_industry_card_image_localized',
  },
  {
    up: migration_20261111_181546_site_settings_measurement.up,
    down: migration_20261111_181546_site_settings_measurement.down,
    name: '20261111_181546_site_settings_measurement',
  },
  {
    up: migration_20261111_213459_service_video.up,
    down: migration_20261111_213459_service_video.down,
    name: '20261111_213459_service_video',
  },
  {
    up: migration_20261111_220539_leads_attribution.up,
    down: migration_20261111_220539_leads_attribution.down,
    name: '20261111_220539_leads_attribution',
  },
  {
    up: migration_20261112_071955_ads_export_credentials.up,
    down: migration_20261112_071955_ads_export_credentials.down,
    name: '20261112_071955_ads_export_credentials',
  },
  {
    up: migration_20261112_084552_hero_mobile_video.up,
    down: migration_20261112_084552_hero_mobile_video.down,
    name: '20261112_084552_hero_mobile_video',
  },
  {
    up: migration_20261112_194530_indexnow_key.up,
    down: migration_20261112_194530_indexnow_key.down,
    name: '20261112_194530_indexnow_key',
  },
  {
    up: migration_20261113_081752_closed_customer.up,
    down: migration_20261113_081752_closed_customer.down,
    name: '20261113_081752_closed_customer',
  },
  {
    up: migration_20261113_090651_closed_value.up,
    down: migration_20261113_090651_closed_value.down,
    name: '20261113_090651_closed_value',
  },
  {
    up: migration_20261120_085941_lead_source.up,
    down: migration_20261120_085941_lead_source.down,
    name: '20261120_085941_lead_source',
  },
  {
    up: migration_20261130_104219_two_variants_catalogue.up,
    down: migration_20261130_104219_two_variants_catalogue.down,
    name: '20261130_104219_two_variants_catalogue',
  },
  {
    up: migration_20261130_122333_catalogue_conversion.up,
    down: migration_20261130_122333_catalogue_conversion.down,
    name: '20261130_122333_catalogue_conversion',
  },
  {
    up: migration_20261209_052430_header_submenu.up,
    down: migration_20261209_052430_header_submenu.down,
    name: '20261209_052430_header_submenu',
  },
  {
    up: migration_20261209_151204_header_submenu_industries.up,
    down: migration_20261209_151204_header_submenu_industries.down,
    name: '20261209_151204_header_submenu_industries',
  },
  {
    up: migration_20261210_090023_cenik_vision_links.up,
    down: migration_20261210_090023_cenik_vision_links.down,
    name: '20261210_090023_cenik_vision_links',
  },
  {
    up: migration_20261210_130813_vision_text_media.up,
    down: migration_20261210_130813_vision_text_media.down,
    name: '20261210_130813_vision_text_media',
  },
  {
    up: migration_20261210_142059_vision_diagram_mobile.up,
    down: migration_20261210_142059_vision_diagram_mobile.down,
    name: '20261210_142059_vision_diagram_mobile',
  },
  {
    up: migration_20261210_181738_industry_section_link.up,
    down: migration_20261210_181738_industry_section_link.down,
    name: '20261210_181738_industry_section_link',
  },
  {
    up: migration_20261211_132422_hero_locale_image.up,
    down: migration_20261211_132422_hero_locale_image.down,
    name: '20261211_132422_hero_locale_image',
  },
  {
    up: migration_20261211_152051_case_study_sections.up,
    down: migration_20261211_152051_case_study_sections.down,
    name: '20261211_152051_case_study_sections',
  },
  {
    up: migration_20261211_190000_header_submenu_data.up,
    down: migration_20261211_190000_header_submenu_data.down,
    name: '20261211_190000_header_submenu_data',
  },
  {
    up: migration_20261213_232701_content_migrations.up,
    down: migration_20261213_232701_content_migrations.down,
    name: '20261213_232701_content_migrations',
  },
  {
    up: migration_20261216_132704_plan_comparison_addon.up,
    down: migration_20261216_132704_plan_comparison_addon.down,
    name: '20261216_132704_plan_comparison_addon',
  },
  {
    up: migration_20261222_113418_payload_3_97.up,
    down: migration_20261222_113418_payload_3_97.down,
    name: '20261222_113418_payload_3_97',
  },
  {
    up: migration_20261222_122353_media_objectkey.up,
    down: migration_20261222_122353_media_objectkey.down,
    name: '20261222_122353_media_objectkey',
  },
  {
    up: migration_20261222_185508_video_embed_localized.up,
    down: migration_20261222_185508_video_embed_localized.down,
    name: '20261222_185508_video_embed_localized'
  },
];
