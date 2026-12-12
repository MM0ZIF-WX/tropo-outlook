=== Tropo Outlook ===
Contributors: mm0zif
Tags: tropo, propagation, VHF, UHF, ducting, Maidenhead
Requires at least: 6.0
Tested up to: 7.2
Stable tag: 1.0.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

VHF/UHF tropospheric ducting outlook for any Maidenhead gridsquare, with path scoring to a target.

== Description ==

Drop `[tropo_outlook]` on a page. Visitors enter their gridsquare and get a ducting score for now plus the best periods over the next 48 hours. They can then score a duct along the path to a chosen city or any Maidenhead locator — the model is sampled along the great-circle route and the weakest stretch sets the score, because a duct that breaks halfway is no duct.

Data comes from the Open-Meteo pressure-level model; radio refractivity follows ITU-R P.453. No API key needed. The visitor's gridsquare is remembered in their own browser only.

Thin ducts and evaporation ducts over the sea are not resolved by the model. The score is a guide to when to listen, not a promise of an opening.

Optional attribute: `[tropo_outlook locator="IO68tf"]` pre-fills a gridsquare.

== Installation ==

1. Upload the plugin folder to `/wp-content/plugins/`, or install the zip via Plugins > Add New > Upload.
2. Activate it.
3. Add `[tropo_outlook]` to any page or post.

== Changelog ==

= 1.0.4 =
* Added GitHub auto-updates: the plugin now checks your GitHub releases once per day and offers a one-click update when a new version is published. Set your repo in TROPO_OUTLOOK_GITHUB_REPO.

= 1.0.1 =
* A visitor's remembered gridsquare now wins over the shortcode default, so their own locator sticks between visits. Enter key runs the lookup.

= 1.0.0 =
* First release: gridsquare outlook (now + 48 hours) and path duct scoring.
