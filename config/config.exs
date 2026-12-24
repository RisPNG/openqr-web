# This file is responsible for configuring your application and its dependencies with the aid of the Config module.
#
# This configuration file is loaded before any dependency and is restricted to this project.

# General application configuration
import Config

config :elixir, :time_zone_database, Tz.TimeZoneDatabase

config :openqr,
  default_qr_payload: "https://openqr.my",
  default_qr_design: %{body_shape: "circle", eye_frame: "follow-body", eye_ball: "small-dots"},
  upload_directory: Path.expand("../var/uploads/public", __DIR__)

config :openqr, OpenQR.Scheduler, jobs: []

config :cinder,
  default_theme: OpenQRWeb.CinderTheme,
  default_page_size: [default: 10, options: [10, 25, 50, 100]]

config :ash_typescript,
  manifest: OpenQR.AshTypescriptManifest,
  output_file: "assets/js/ash_rpc.ts",
  run_endpoint: "/rpc/run",
  validate_endpoint: "/rpc/validate",
  input_field_formatter: :camel_case,
  output_field_formatter: :camel_case,
  require_tenant_parameters: false,
  generate_zod_schemas: false,
  generate_phx_channel_rpc_actions: false,
  generate_validation_functions: true,
  zod_import_path: "zod",
  zod_schema_suffix: "ZodSchema",
  phoenix_import_path: "phoenix"

config :ex_cldr, default_backend: OpenQR.Cldr

config :ex_money, auto_start_exchange_rate_service: false

config :mime,
  extensions: %{"json" => "application/vnd.api+json"},
  types: %{"application/vnd.api+json" => ["json"]}

config :ash_json_api,
  show_public_calculations_when_loaded?: false,
  authorize_update_destroy_with_error?: true

config :ash,
  default_string_length_count: :codepoints,
  allow_forbidden_field_for_relationships_by_default?: true,
  include_embedded_source_by_default?: false,
  show_keysets_for_all_actions?: false,
  default_page_type: :keyset,
  policies: [no_filter_static_forbidden_reads?: false],
  keep_read_action_loads_when_loading?: false,
  default_actions_require_atomic?: true,
  read_action_after_action_hooks_in_order?: true,
  bulk_actions_default_to_errors?: true,
  transaction_rollback_on_error?: true,
  redact_sensitive_values_in_errors?: true

config :spark,
  formatter: [
    remove_parens?: true,
    "Ash.Resource": [
      section_order: [
        :json_api,
        :resource,
        :code_interface,
        :actions,
        :policies,
        :pub_sub,
        :preparations,
        :changes,
        :validations,
        :multitenancy,
        :attributes,
        :relationships,
        :calculations,
        :aggregates,
        :identities
      ]
    ],
    "Ash.Domain": [
      section_order: [
        :json_api,
        :resources,
        :policies,
        :authorization,
        :domain,
        :execution
      ]
    ]
  ]

config :openqr,
  generators: [timestamp_type: :utc_datetime],
  ash_domains: []

# Configure the endpoint
config :openqr, OpenQRWeb.Endpoint,
  url: [host: "localhost"],
  adapter: Bandit.PhoenixAdapter,
  render_errors: [
    formats: [html: OpenQRWeb.ErrorHTML, json: OpenQRWeb.ErrorJSON],
    layout: false
  ],
  pubsub_server: OpenQR.PubSub,
  live_view: [signing_salt: "aPYv4iIq"]

# Configure the mailer
#
# By default it uses the "Local" adapter which stores the emails locally. You can see the emails in your browser, at "/dev/mailbox".
#
# For production it's recommended to configure a different adapter at the `config/runtime.exs`.
config :openqr, OpenQR.Mailer, adapter: Swoosh.Adapters.Local

windows? = match?({:win32, _}, :os.type())

if windows? do
  config :phoenix_live_view, :colocated_assets, disable_symlink_warning: true
end

# Configure esbuild (the version is required)
config :esbuild,
  version: "0.28.2",
  openqr: [
    args:
      ~w(app=js/app.js qr-scanner-worker=js/qr_scanner_worker.js --bundle --format=esm --splitting --legal-comments=linked --target=es2022 --outdir=../priv/static/assets --public-path=/assets --loader:.wasm=file --external:/fonts/* --external:/images/* --alias:@=.),
    cd: Path.expand("../assets", __DIR__),
    env: %{
      "NODE_PATH" =>
        Enum.join(
          [
            Path.expand("../assets/node_modules", __DIR__),
            Path.expand("../deps", __DIR__),
            Path.expand(Mix.Project.build_path()),
            Path.expand("../_build/dev", __DIR__)
          ],
          if(windows?, do: ";", else: ":")
        )
    }
  ]

# Configure tailwind (the version is required)
config :tailwind,
  version: "4.3.3",
  openqr: [
    args: ~w(
      --input=assets/css/app.css
      --output=priv/static/assets/css/app.css
    ),
    cd: Path.expand("..", __DIR__)
  ]

# Configure Elixir's Logger
config :logger, :default_formatter,
  format: "$time $metadata[$level] $message\n",
  metadata: [:request_id]

# Use Jason for JSON parsing in Phoenix
config :phoenix, :json_library, Jason

config :phoenix_ecto,
  exclude_ecto_exceptions_from_plug: [
    Phoenix.Ecto.PendingMigrationError,
    Phoenix.Ecto.StorageNotCreatedError
  ]

# Import environment specific config. This must remain at the bottom of this file so it overrides the configuration defined above.
import_config "#{config_env()}.exs"
