<?php
/**
 * Plugin Name: Tropo Outlook
 * Description: VHF/UHF tropospheric ducting outlook for any Maidenhead gridsquare, plus path scoring to a target locator or city. Open-Meteo pressure-level model, ITU-R P.453 refractivity.
 * Version: 1.0.4
 * Author: Marcus Hazel-McGown, MM0ZIF
 * License: GPL-2.0-or-later
 */

if (!defined('ABSPATH')) {
    exit;
}

define('TROPO_OUTLOOK_VERSION', '1.0.4');

/**
 * GitHub repository that holds the plugin source. Releases created here are
 * used for auto-updates. Replace the placeholder with your real repo.
 *
 * Example: 'MM0ZIF-WX/tropo-outlook'
 */
define('TROPO_OUTLOOK_GITHUB_REPO', 'MM0ZIF-WX/tropo-outlook');

require_once plugin_dir_path(__FILE__) . 'includes/class-tropo-outlook-updater.php';

add_shortcode('tropo_outlook', 'tropo_outlook_render');

function tropo_outlook_render($atts) {
    $atts = shortcode_atts(array(
        'locator' => '',
    ), $atts, 'tropo_outlook');

    wp_enqueue_script(
        'tropo-outlook',
        plugin_dir_url(__FILE__) . 'assets/tropo-outlook.js',
        array(),
        TROPO_OUTLOOK_VERSION,
        true
    );
    wp_enqueue_style(
        'tropo-outlook',
        plugin_dir_url(__FILE__) . 'assets/tropo-outlook.css',
        array(),
        TROPO_OUTLOOK_VERSION
    );

    $id = 'tropo-outlook-' . wp_unique_id();
    ob_start();
    ?>
    <div class="tropo-outlook" id="<?php echo esc_attr($id); ?>" data-default-locator="<?php echo esc_attr(strtoupper($atts['locator'])); ?>">
        <p class="tropo-outlook-home">
            <label>Your gridsquare
                <input type="text" class="tropo-home-loc" size="8" placeholder="IO68tf" autocomplete="off">
            </label>
            <button type="button" class="tropo-home-go">Get my tropo outlook</button>
        </p>
        <div class="tropo-home-out" aria-live="polite"></div>
        <p class="tropo-outlook-path">
            <label>Score a duct to
                <select class="tropo-target">
                    <option value="">Choose a target…</option>
                    <option value="57.15,-2.09">Aberdeen</option>
                    <option value="55.95,-3.19">Edinburgh</option>
                    <option value="55.86,-4.25">Glasgow</option>
                    <option value="54.60,-5.93">Belfast</option>
                    <option value="53.35,-6.26">Dublin</option>
                    <option value="64.15,-21.94">Reykjavik</option>
                    <option value="60.39,5.32">Bergen</option>
                    <option value="51.51,-0.13">London</option>
                    <option value="custom">Custom locator…</option>
                </select>
            </label>
            <label class="tropo-target-loc-wrap" hidden>Locator
                <input type="text" class="tropo-target-loc" size="8" placeholder="IO91wm" autocomplete="off">
            </label>
            <button type="button" class="tropo-path-go">Score the path</button>
        </p>
        <div class="tropo-path-out" aria-live="polite"></div>
        <p class="tropo-outlook-note">Open-Meteo pressure-level model; radio refractivity per ITU-R P.453. Thin ducts and evaporation ducts over the sea are not resolved. A guide to when to listen, not a promise of an opening.</p>
        <p class="tropo-outlook-credit" style="font-size:0.8em;margin-top:1em;border-top:1px solid #ddd;padding-top:0.5em;">
            <a href="https://github.com/MM0ZIF-WX/tropo-outlook" target="_blank">Tropo-Outlook</a> developed by <a href="https://mm0zif.radio" target="_blank">MM0ZIF</a> for Wordpress.
        </p>
    </div>
    <?php
    return ob_get_clean();
}

// Kick off the GitHub auto-updater once the plugin is loaded.
new Tropo_Outlook_Updater(
    plugin_basename(__FILE__),
    TROPO_OUTLOOK_GITHUB_REPO,
    TROPO_OUTLOOK_VERSION
);
