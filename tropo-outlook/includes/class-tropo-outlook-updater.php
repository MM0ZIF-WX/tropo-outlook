<?php
/**
 * GitHub auto-updater for Tropo Outlook.
 *
 * Checks the GitHub API for the latest release once per day and, when a newer
 * version is available, injects an update into WordPress's plugin update
 * system. The standard "Update now" link then appears on the Plugins page and
 * WordPress downloads and installs the release zipball automatically.
 *
 * The repository must be public (or you must add a GitHub token) and at least
 * one release must be published for updates to work.
 */

if (!defined('ABSPATH')) {
    exit;
}

class Tropo_Outlook_Updater {

    /**
     * Plugin basename, e.g. tropo-outlook/tropo-outlook.php
     *
     * @var string
     */
    private $plugin_file;

    /**
     * GitHub repository, e.g. owner/repo
     *
     * @var string
     */
    private $github_repo;

    /**
     * Current plugin version.
     *
     * @var string
     */
    private $current_version;

    /**
     * Option key used to cache the latest GitHub release.
     *
     * @var string
     */
    private $cache_key = 'tropo_outlook_github_release';

    /**
     * Option key recording the last time we refreshed the cache.
     *
     * @var string
     */
    private $check_key = 'tropo_outlook_github_last_check';

    /**
     * How long to cache the GitHub release check (24 hours).
     *
     * @var int
     */
    private $cache_for = DAY_IN_SECONDS;

    /**
     * @param string $plugin_file Plugin basename.
     * @param string $github_repo GitHub repository as owner/repo.
     * @param string $current_version Current plugin version.
     */
    public function __construct($plugin_file, $github_repo, $current_version) {
        $this->plugin_file = $plugin_file;
        $this->github_repo = $github_repo;
        $this->current_version = $current_version;

        // Refresh the cache once per day on admin screens.
        add_action('admin_init', array($this, 'maybe_refresh_cache'));
        // Inject our update into WordPress's update transient.
        add_filter('pre_set_site_transient_update_plugins', array($this, 'filter_plugin_updates'));
    }

    /**
     * Drops the cached GitHub release once per day so the next page load
     * re-fetches the latest release from the API.
     */
    public function maybe_refresh_cache() {
        if (!is_admin()) {
            return;
        }

        $last_check = (int) get_option($this->check_key, 0);
        if (false === $last_check || (time() - $last_check) > $this->cache_for) {
            delete_option($this->cache_key);
            update_option($this->check_key, time());
        }
    }

    /**
     * Fetches the latest release from the GitHub API.
     *
     * @return array|false Release data or false on failure.
     */
    public function get_github_release() {
        $cached = get_option($this->cache_key);
        if (false !== $cached) {
            return $cached;
        }

        $api_url = 'https://api.github.com/repos/' . $this->github_repo . '/releases/latest';

        $response = wp_remote_get($api_url, array(
            'timeout'    => 15,
            'user-agent' => 'Tropo-Outlook-WordPress-Plugin/' . $this->current_version,
            'headers'    => array(
                'Accept' => 'application/vnd.github+json',
            ),
        ));

        if (is_wp_error($response)) {
            return false;
        }

        $code = wp_remote_retrieve_response_code($response);
        if ($code !== 200) {
            return false;
        }

        $data = json_decode(wp_remote_retrieve_body($response), true);
        if (!is_array($data) || empty($data['tag_name'])) {
            return false;
        }

        $version = ltrim($data['tag_name'], 'v');
        $release = array(
            'version'     => $version,
            'package_url' => !empty($data['zipball_url']) ? $data['zipball_url'] : '',
            'url'         => !empty($data['html_url']) ? $data['html_url'] : '',
            'notes'       => !empty($data['body']) ? $data['body'] : '',
        );

        // Cache for 24 hours.
        update_option($this->cache_key, $release);

        return $release;
    }

    /**
     * Filters WordPress's plugin update transient to add our GitHub update.
     *
     * @param object $value The update_plugins transient.
     * @return object
     */
    public function filter_plugin_updates($value) {
        if (!is_object($value)) {
            return $value;
        }

        $release = $this->get_github_release();
        if (!$release || empty($release['package_url'])) {
            return $value;
        }

        // Only offer an update when GitHub has a newer version.
        if (version_compare($this->current_version, $release['version'], '>=')) {
            return $value;
        }

        $value->response[$this->plugin_file] = (object) array(
            'slug'           => $this->get_plugin_slug(),
            'plugin'         => $this->plugin_file,
            'new_version'    => $release['version'],
            'url'            => $release['url'],
            'package'        => $release['package_url'],
            'upgrade_notice' => $release['notes'],
        );

        return $value;
    }

    /**
     * Derives the plugin slug from the plugin basename.
     *
     * @return string
     */
    private function get_plugin_slug() {
        $parts = explode('/', $this->plugin_file);
        return $parts[0] ?? $this->plugin_file;
    }
}
