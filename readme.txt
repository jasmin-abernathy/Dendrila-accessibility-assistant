=== Dendrila Accessibility Assistant ===
Contributors: juliane16
Tags: accessibility, alt text, elementor, divi, content
Requires at least: 6.5
Tested up to: 7.2
Stable tag: 0.2.3-alpha
Requires PHP: 8.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html

Editorial accessibility guidance and local browser checks for WordPress, Elementor and Divi.

== Description ==

Dendrila Accessibility Assistant is an experimental, read-only editorial accessibility assistant. It helps authors find issues, understand their impact, and correct the original content. It does not certify WCAG or RGAA compliance.

* Review stored HTML for missing image alternatives, file-name-like alternatives, empty headings, heading order, apparent missing form labels and accessible control names.
* Scan published content and eligible media in resumable batches of 10 posts and 40 images, with estimated progress, pause/resume and paginated reports. Reports may expire after seven days or earlier in an external cache. 100% indicates completion of the planned pass, not accessibility.
* Inspect known Elementor settings, including images, headings, buttons, rich text, HTML, tabs and form labels. Inspect Divi 4 shortcodes and known Divi 5 native text, image, button, heading, blurb and contact-field settings. Follow public synced Gutenberg patterns within explicit limits. Builder data is never rewritten.
* See non-blocking image reminders during Gutenberg editing and before publication, select affected image blocks, and review the last saved content from recognized Elementor and Divi editor panels. A bounded recent-media count and direct correction links appear in the accessibility dashboard. Complex images need a short alternative and a detailed description accessible in the page; the role confirmation does not verify that contextual description.
* Receive contextual guidance on selected Gutenberg blocks and recognized Elementor or Divi editor fields. Open the appropriate editor from the report.
* Review image alt text, captions and descriptions. Explicitly confirm an informative, decorative or complex default role in supported media interfaces after saving the native alternative; existing media and imports are not blocked. An image's role depends on its use.
* Open an authenticated, explicit browser audit of the rendered page. Review images, headings, links, controls, labels (including broken or ambiguous label associations), missing or ambiguous ARIA references, candidate skip links, landmarks, frames, tables, media, simple computed text contrast, small targets and narrow-screen overflow. Locate findings on the page and rerun after changes.
* Observe actual keyboard focus transitions during a guided pass. Complete the manual checklist for keyboard operation, assistive technology, zoom, complex contrast and dynamic behavior. Findings link to relevant WCAG 2.2 and RGAA 4.1.2 test families.
* Optionally enable a compact eye button on public pages in Accessibility settings. Visitors can switch to a reversible reading style with clearer text, strong contrast on supported content surfaces, decorative gradient removal, larger controls, underlined text links, visible focus and reduced motion. Recognized standard Divi content rows and columns are displayed vertically without removing links, images or forms. The reading presentation reflows supported block headers and WooCommerce product catalogues at narrow widths, styles supported classic archives as cards, and improves the contrast of monochrome decorative SVG command icons without recoloring multicolor artwork. The Events Calendar controls receive targeted reading styles. The preference is stored in their browser, not sent to a server. Administrators choose the lower left or right position; off by default. This is a supplementary reading aid, not a substitute for correcting accessibility issues.
* Preview and audit the reading presentation from the administrator's audit panel, without changing public settings or visitor preferences. Dendrila Retro's native reading mode takes precedence when available; the plugin avoids a duplicate public eye. Reports identify the presentation and provider.
* Save and confirm the image role and alternative together from a single action in the guided dashboard, with a native role selector and checked metadata. Existing alt attributes stored inside individual page layouts may need separate edits.
* Export the browser report locally as JSON. No external service, telemetry, automatic transmission, remote audit server or automatic content changes are required.

The interface is available in English and French. The French translation is bundled and follows the WordPress locale, independently of WordPress.org translation pack approval. This is an alpha intended for isolated test installations. Browser findings are heuristic and depend on the viewport, login state and visible page state. Complex backgrounds, iframes, shadow roots and interaction states require additional checks. No global compliance score is provided.

== Installation ==

Install the plugin ZIP on a test WordPress site. Activate it, open Accessibility in the administration menu, and start the stored-content scan. Use the editor guidance and the explicit rendered-page audit links to review and verify corrections.

== Frequently Asked Questions ==

= Does this certify WCAG or RGAA compliance? =

No. Automated and guided checks cover only part of the relevant criteria.

= Does it rewrite builder layouts? =

No. Only explicit media review actions modify accessibility metadata; the assistant never rewrites builder data or stored page content.

= Does it use an external service? =

No. Stored checks run locally on WordPress. Rendered checks and exports run in the current administrator's browser.

== Changelog ==

= 0.2.3-alpha =
* Native English and French localization of administrative, editor and browser interfaces, including bundled translation catalogs.

= 0.2.2-alpha =
* Non-blocking Gutenberg image reminders and pre-publication checklist with direct block selection.
* Media review guidance for informative, decorative and complex images; recent-media review count and direct correction links.
* Contextual builder reminders and on-demand review of saved Elementor and Divi content.

= 0.2.1-alpha =
* Restore visual hierarchy in supported classic archives and improve monochrome command icon contrast, including The Events Calendar controls.
* Refine rendered checks for broken and ambiguous label/ARIA associations, composite controls and candidate bypass links.
* Refine the same test version: native, labelled media role selector and one save action; improved responsive block header, catalogues, continuous multiline button backgrounds and reading typography.
* Compare original and reading views directly in the authenticated audit, even with the public eye disabled; separate manual and keyboard observations and identify the current view and provider in JSON.
* Recognize native Dendrila Retro reading controls, defer to themes with native preference persistence, preserve the visitor's explicit local choice on older compatible versions without another eye, and preview the theme's own mode without changing the saved choice.
* Improve visual field-label checks, potential and observed hidden focus, individual unknown contrasts, and precise DOM locators.
* Explicitly save and verify media alternative text and role, without losing the text when validation is incomplete.

= 0.2.0-alpha =
* Optional public reading mode and eye button, linear standard Divi content, stronger text and button contrast, larger controls, responsive block-theme title and navigation wrapping; safer read-only query handling and nonce-protected scan continuation.

= 0.1.0-alpha =
* Read-only stored-content and builder diagnostics; resumable scan and image review.
* Browser DOM and contrast checks, keyboard observation, manual checklist and local export.
* Contextual editor guidance and WCAG/RGAA references.
