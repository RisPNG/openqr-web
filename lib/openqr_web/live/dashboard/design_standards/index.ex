defmodule OpenQRWeb.Dashboard.DesignStandardsLive.Index do
  use OpenQRWeb, :live_view

  alias OpenQRWeb.CoreComponents.Calendar, as: CalendarUtils
  alias OpenQR.CoreUtils.Parse
  alias OpenQR.CoreUtils.Parse.Color
  alias OpenQRWeb.Dashboard.DesignStandardsLive.CinderEntry

  on_mount {Layouts, :compact_layout}

  embed_templates "index_compact.html"

  @compact_components [
    {"local",
     [
       {"inputs", "Inputs"},
       {"dates", "Dates"},
       {"uploads", "Uploads"},
       {"actions", "Actions"},
       {"appearance", "Appearance"},
       {"calendar", "Calendar"},
       {"icons", "Icons"},
       {"controls", "Controls"},
       {"data", "Data"}
     ]},
    {"ecosystem", [{"lists", "Lists"}, {"ui-kit", "UI kit"}, {"pages", "Pages"}]}
  ]

  @role_options [{"Administrator", "admin"}, {"Designer", "designer"}, {"Viewer", "viewer"}]

  @appearance_colors [
    {"primary", "bg-primary"},
    {"secondary", "bg-secondary"},
    {"content", "bg-content"},
    {"subcontent", "bg-subcontent"},
    {"brand", "bg-brand"},
    {"info", "bg-info"},
    {"success", "bg-success"},
    {"warning", "bg-warning"},
    {"error", "bg-error"},
    {"outline", "bg-transparent"},
    {"dark", "bg-transparent overlay-dark"},
    {"light", "bg-transparent overlay-light"}
  ]

  @appearance_opacities [
    {10, "overlay-opacity"},
    {25, "overlay-opacity-[0.25]"},
    {50, "overlay-opacity-[0.5]"},
    {100, "overlay-opacity-[1]"}
  ]

  @appearance_overlays [
    {"dark", "Dark overlay", "overlay-dark", "text-content-inverse dark:text-content",
     [
       {10, "overlay-dark"},
       {25, "overlay-dark-[0.25]"},
       {50, "overlay-dark-[0.5]"},
       {100, "overlay-dark-[1]"}
     ]},
    {"light", "Light overlay", "overlay-light", "text-content-inverse dark:text-content",
     [
       {10, "overlay-light"},
       {25, "overlay-light-[0.25]"},
       {50, "overlay-light-[0.5]"},
       {100, "overlay-light-[1]"}
     ]}
  ]

  @dependency_pages [
    %{
      id: "scalar",
      name: "Scalar",
      source: "scalar_api_plug",
      path: "/api/json/scalar",
      availability: "always"
    },
    %{
      id: "dashboard",
      name: "Live Dashboard",
      source: "Phoenix LiveDashboard",
      path: "/dashboard/dev/dashboard",
      availability: "dev only"
    },
    %{
      id: "mailbox",
      name: "Mailbox Preview",
      source: "Swoosh",
      path: "/dashboard/dev/mailbox",
      availability: "dev only"
    }
  ]

  @dependency_options Enum.map(@dependency_pages, fn page ->
                        {"#{page.name} (#{page.source})", page.path}
                      end)

  @input_render_modes Enum.find(
                        OpenQRWeb.CoreComponents.__components__().input.attrs,
                        &(&1.name == :render_as)
                      ).opts[:values]

  @input_examples [
    {:project_name, "text", "Text"},
    {:email, "email", "Email"},
    {:password, "password", "Password"},
    {:budget, "number", "Number"},
    {:launch_date, "date", "Date"},
    {:launch_time, "time", "Time"},
    {:launch_week, "week", "Week"},
    {:launch_month, "month", "Month"},
    {:launch_at, "datetime-local", "Datetime"},
    {:accent, "color", "Color"},
    {:search, "search", "Search"},
    {:website, "url", "URL"},
    {:phone, "tel", "Telephone"},
    {:native_role, "select", "Select"},
    {:role, "combobox", "Combobox"},
    {:notes, "textarea", "Textarea"},
    {:enabled, "checkbox", "Checkbox"},
    {:switch, "switch", "Switch"},
    {:upload, "file", "File"},
    {:contact_method, "radio", "Radio"},
    {:compute_plan, "radio-card", "Radio card"},
    {:hidden_token, "hidden", "Hidden"}
  ]

  @upload_options [accept: ~w(.png .jpg .jpeg .gif .webp .pdf .txt), max_file_size: 1_000_000]

  @table_examples [
    %{section: "Header", scope: "Page framing", status: "Ready"},
    %{section: "Inputs", scope: "Form states", status: "Ready"},
    %{section: "Dependencies", scope: "Combobox + pages", status: "Ready"}
  ]

  @list_examples [
    {"Surface", "Local core components"},
    {"Theme", "Shared dark and light tokens"},
    {"Flash", "Global toast stack"},
    {"Tabs", "Single LiveView state"}
  ]

  @showcase_defaults %{
    "header" => %{
      "variant" => "default",
      "actions" => true,
      "disabled" => false,
      "tooltip" => false,
      "navigation" => false
    },
    "flash" => %{
      "kind" => "info",
      "title" => false,
      "icon" => false,
      "spinner" => false,
      "duration" => "default"
    },
    "theme" => %{"inset" => true},
    "uploads" => %{
      "labels" => true,
      "disabled" => false,
      "required" => false,
      "tooltip" => false,
      "stored" => true,
      "selection" => "single",
      "preview_as" => "thumbnail",
      "preview" => true,
      "editor" => "false",
      "errors" => false
    },
    "actions" => %{
      "selected" => "create",
      "disabled" => false,
      "custom_icon" => false,
      "tooltip" => true,
      "count" => "2"
    },
    "calendar" => %{
      "events" => true,
      "variant" => "solid",
      "color" => "brand",
      "timer" => "elapsed"
    },
    "table" => %{"empty" => false, "actions" => true, "clickable" => false, "status" => true},
    "list" => %{"titles" => true, "count" => "4"},
    "icons" => %{"name" => "hero-sparkles", "size" => "5", "color" => "content", "label" => true},
    "dialog" => %{"title" => true, "actions" => true},
    "cinder" => %{
      "layout" => "table",
      "filters" => true,
      "search" => true,
      "sort" => true,
      "pagination" => true,
      "columns" => "3"
    },
    "combobox" => %{
      "mode" => "single",
      "render_as" => "enabled",
      "prompt" => true,
      "clear_button" => true,
      "allow_custom" => false,
      "disabled" => false
    },
    "ui_kit" => %{
      "alert" => "info",
      "badge" => "brand",
      "progress" => "72",
      "step" => "2",
      "menu" => true
    },
    "pages" => %{"selected" => "scalar"}
  }

  @impl true
  def mount(_params, _session, socket) do
    now = DateTime.utc_now()
    timezone = socket.assigns.user_timezone
    today = now |> DateTime.shift_zone!(timezone) |> DateTime.to_date()

    morning =
      case DateTime.new(today, ~T[09:00:00], timezone) do
        {:ok, local} -> local
        {:ambiguous, first, _second} -> first
        {:gap, _before, following} -> following
      end
      |> DateTime.shift_zone!("Etc/UTC")

    record_entries = [
      %{
        "id" => "1",
        "code" => "DESIGN",
        "name" => "Design review",
        "quantity" => "2",
        "notes" => "Check the shared form components.",
        "status" => "Draft"
      },
      %{
        "id" => "2",
        "code" => "BUILD",
        "name" => "Build the showcase",
        "quantity" => "1",
        "notes" => "Try adding and removing entries.",
        "status" => "Draft"
      },
      %{
        "id" => "3",
        "code" => "CHECK",
        "name" => "Check the interactions",
        "quantity" => "3",
        "notes" => "Save changes, then use Back to discard later edits.",
        "status" => "Draft"
      },
      %{
        "id" => "4",
        "code" => "RELEASE",
        "name" => "Prepare the release",
        "quantity" => "1",
        "notes" => "Send or archive the selected entry.",
        "status" => "Draft"
      }
    ]

    {:ok,
     socket
     |> allow_upload(:demo_files, Keyword.put(@upload_options, :max_entries, 1))
     |> assign(:show_modal, false)
     |> assign(:upload_form, to_form(%{}, as: :upload))
     |> assign(:upload_mode, "enabled")
     |> assign(:stored_files, ["/images/logo.svg"])
     |> assign(:preview_names, %{})
     |> assign(:uploaded_names, [])
     |> assign(:timer_start, now)
     |> assign(:timer_finish, DateTime.add(now, 60, :second))
     |> assign(:submitted_at, nil)
     |> assign(:record_entries, record_entries)
     |> assign(:record_saved_entries, record_entries)
     |> assign(:record_form, to_form(%{}, as: :records))
     |> assign(:record_selected, "1")
     |> assign(:record_next_id, 5)
     |> assign(:record_mode, "enabled")
     |> assign(:record_columns, 2)
     |> assign(:record_message, "Edit the sample entries and try each action.")
     |> assign(:calendar_view, :month)
     |> assign(:calendar_cursor, today)
     |> assign(:calendar_selected, nil)
     |> assign(:calendar_resources, [%{id: "room-a", label: "Room A", sublabel: "Meeting room"}])
     |> assign(:calendar_events, [
       %{
         id: "planning",
         title: "Planning",
         start: morning,
         finish: DateTime.add(morning, 90, :minute),
         color: :brand,
         resource_id: "room-a"
       },
       %{
         id: "review",
         title: "Review",
         start: DateTime.add(morning, 30, :minute),
         finish: DateTime.add(morning, 120, :minute),
         color: :info,
         resource_id: "room-a"
       }
     ])
     |> assign(:current_tab, "local")
     |> assign(:role_options, @role_options)
     |> assign(:compact_components, @compact_components)
     |> assign(
       :compact_component_tabs,
       Map.new(@compact_components, fn {group, [{first, _label} | _]} -> {group, first} end)
     )
     |> assign(:dependency_form, to_form(%{}, as: :dependency))
     |> assign(:dependency_pages, @dependency_pages)
     |> assign(:dependency_options, @dependency_options)
     |> assign(
       :local_form,
       to_form(
         %{
           "hidden_token" => "LT-LOCAL",
           "project_name" => "Layout Test",
           "email" => "builder@openqr.dev",
           "password" => "password123",
           "budget" => "24000",
           "launch_date" => "2026-04-23",
           "launch_time" => "09:30",
           "launch_week" => "2026-W17",
           "launch_month" => "2026-04",
           "launch_at" => "2026-04-23T09:30",
           "accent" => "#c9822b",
           "search" => "flash button",
           "website" => "https://phoenixframework.org",
           "phone" => "+60 123456789",
           "notes" => "Core components, layout flow, dependency surfaces.",
           "role" => "admin",
           "native_role" => "admin",
           "enabled" => true,
           "switch" => true,
           "contact_method" => "email",
           "compute_plan" => "6-core",
           "upload" => nil
         },
         as: :local
       )
     )
     |> assign(:input_render_modes, @input_render_modes)
     |> assign(:input_examples, @input_examples)
     |> assign(:input_populated_values, %{})
     |> assign(:input_config, %{
       "render_as" => "enabled",
       "variant" => "default",
       "select_mode" => "single",
       "combobox_mode" => "single"
     })
     |> assign(:showcase, @showcase_defaults)
     |> assign(:appearance_colors, @appearance_colors)
     |> assign(:appearance_opacities, @appearance_opacities)
     |> assign(:appearance_overlays, @appearance_overlays)
     |> assign(:cinder_preview_state, %{})
     |> assign(:selected_dependencies, [])
     |> assign(:table_selection, nil)
     |> assign(:table_examples, @table_examples)
     |> assign(:list_examples, @list_examples)
     |> assign(:input_states, %{
       "empty" => false,
       "unlabeled" => false,
       "placeholder" => false,
       "required" => false,
       "errors" => false,
       "disabled" => false,
       "readonly" => false,
       "fieldset_disabled" => false,
       "tooltip" => false,
       "constraints" => false,
       "datalist" => false,
       "multiple" => false,
       "capture" => false,
       "custom_class" => false,
       "custom_error_class" => false,
       "prompt" => false,
       "textarea_size" => false
     })
     |> assign(:page_title, "Design Standards")
     |> assign(:showcase_query, Ash.Query.sort(CinderEntry, sequence: :asc))}
  end

  @impl true
  def handle_params(_params, uri, %{assigns: %{live_action: :legacy}} = socket) do
    path = ~p"/dashboard/dev_panel/design_standards"
    path = if query = URI.parse(uri).query, do: path <> "?" <> query, else: path
    {:noreply, redirect(socket, to: path)}
  end

  def handle_params(_params, _uri, socket), do: {:noreply, socket}

  @impl true
  def handle_event("local_change", params, socket) do
    previous =
      Map.reject(socket.assigns.local_form.params, fn {field, _value} ->
        String.starts_with?(field, "_unused_")
      end)

    incoming =
      params
      |> Map.get("local", %{})
      |> Map.new(fn {field, value} ->
        if field in ~w(native_role role) and is_list(value),
          do: {field, Enum.reject(value, &(&1 == ""))},
          else: {field, value}
      end)

    params = Map.merge(previous, incoming)

    errors =
      case Ash.Type.cast_input(Color, params["accent"]) do
        {:ok, _color} -> []
        {:error, message} -> [accent: {message, []}]
      end

    {:noreply, assign(socket, :local_form, to_form(params, as: :local, errors: errors))}
  end

  def handle_event("local_save", params, socket) do
    previous =
      Map.reject(socket.assigns.local_form.params, fn {field, _value} ->
        String.starts_with?(field, "_unused_")
      end)

    incoming =
      params
      |> Map.get("local", %{})
      |> Map.put_new("launch_at", "")
      |> Map.reject(fn {field, _value} -> String.starts_with?(field, "_unused_") end)
      |> Map.new(fn {field, value} ->
        if field in ~w(native_role role) and is_list(value),
          do: {field, Enum.reject(value, &(&1 == ""))},
          else: {field, value}
      end)

    params = Map.merge(previous, incoming)

    errors =
      case Ash.Type.cast_input(Color, params["accent"]) do
        {:ok, _color} -> []
        {:error, message} -> [accent: {message, []}]
      end

    instant =
      Parse.to_datetime(params["launch_at"],
        source_timezone: socket.assigns.user_timezone,
        on_invalid: :error
      )

    errors =
      case instant do
        %DateTime{} ->
          errors

        invalid ->
          message =
            case invalid do
              {:error, :ambiguous_datetime} ->
                "This local time occurs twice. Choose another time."

              {:error, :nonexistent_datetime} ->
                "This local time does not exist. Choose another time."

              _ ->
                "Enter a valid date and time."
            end

          Keyword.put(errors, :launch_at, {message, []})
      end

    case errors do
      [] ->
        {:noreply,
         socket
         |> assign(:local_form, to_form(params, as: :local))
         |> assign(:submitted_at, instant)
         |> put_flash(:info, "Example form submitted.")}

      errors ->
        {:noreply,
         assign(
           socket,
           :local_form,
           to_form(params, as: :local, errors: errors)
         )}
    end
  end

  def handle_event("toggle_input_state", %{"state" => state}, socket) do
    socket = update(socket, :input_states, &Map.update!(&1, state, fn enabled -> not enabled end))

    socket =
      if state == "empty" do
        {populated, values} =
          if socket.assigns.input_states["empty"] do
            populated =
              Map.reject(socket.assigns.local_form.params, fn {field, _value} ->
                String.starts_with?(field, "_unused_")
              end)

            {populated, Map.new(populated, fn {field, _value} -> {field, nil} end)}
          else
            {socket.assigns.input_populated_values, socket.assigns.input_populated_values}
          end

        socket
        |> assign(:input_populated_values, populated)
        |> assign(
          :local_form,
          to_form(Map.merge(socket.assigns.local_form.params, values), as: :local)
        )
      else
        socket
      end

    {:noreply, socket}
  end

  def handle_event("set_input_config", %{"option" => option, "choice" => value}, socket) do
    socket =
      if option == "checked",
        do: socket,
        else: update(socket, :input_config, &Map.replace!(&1, option, value))

    socket =
      case option do
        option when option in ~w(select_mode combobox_mode) ->
          field = if option == "select_mode", do: "native_role", else: "role"
          params = socket.assigns.local_form.params
          populated = socket.assigns.input_populated_values

          selected =
            if value == "single",
              do: List.first(List.wrap(params[field])),
              else: List.wrap(params[field])

          populated =
            if Map.has_key?(populated, field) do
              Map.update!(populated, field, fn selected ->
                if value == "single",
                  do: List.first(List.wrap(selected)),
                  else: List.wrap(selected)
              end)
            else
              populated
            end

          socket
          |> assign(:local_form, to_form(Map.put(params, field, selected), as: :local))
          |> assign(:input_populated_values, populated)

        "checked" ->
          checked = value == "true"

          socket =
            if socket.assigns.input_states["empty"] do
              update(
                socket,
                :input_populated_values,
                &Map.merge(&1, %{"enabled" => checked, "switch" => checked})
              )
            else
              socket
            end

          assign(
            socket,
            :local_form,
            to_form(
              Map.merge(socket.assigns.local_form.params, %{
                "enabled" => checked,
                "switch" => checked
              }),
              as: :local
            )
          )

        _ ->
          socket
      end

    {:noreply, socket}
  end

  def handle_event(
        "set_showcase_option",
        %{"section" => section, "option" => option, "choice" => value},
        socket
      ) do
    {:noreply, configure_showcase_preview(socket, section, %{option => value})}
  end

  def handle_event("showcase_change", %{"section" => section, "showcase" => options}, socket) do
    {:noreply, configure_showcase_preview(socket, section, options)}
  end

  def handle_event("toggle_showcase_option", %{"section" => section, "option" => option}, socket) do
    {:noreply,
     configure_showcase_preview(socket, section, %{
       option => not socket.assigns.showcase[section][option]
     })}
  end

  def handle_event("inspect_table_row", %{"section" => section}, socket) do
    {:noreply, assign(socket, :table_selection, section)}
  end

  def handle_event("reset_timer", _params, socket) do
    now = DateTime.utc_now()
    {:noreply, assign(socket, timer_start: now, timer_finish: DateTime.add(now, 60, :second))}
  end

  def handle_event("preview_flash", _params, socket) do
    options = socket.assigns.showcase["flash"]
    kind = String.to_existing_atom(options["kind"])

    payload = %{
      msg: "Layout test #{options["kind"]} flash is alive.",
      title: if(options["title"], do: "Example notification"),
      icon: if(options["icon"], do: "hero-bell"),
      show_spinner: options["spinner"],
      duration: if(options["duration"] != "default", do: String.to_integer(options["duration"]))
    }

    {:noreply, put_flash(socket, kind, payload)}
  end

  def handle_event("show_modal", _params, socket),
    do: {:noreply, assign(socket, :show_modal, true)}

  def handle_event("hide_modal", _params, socket),
    do: {:noreply, assign(socket, :show_modal, false)}

  def handle_event("record_change", %{"records" => params}, socket) do
    entries =
      Enum.map(socket.assigns.record_entries, fn entry ->
        changes = params |> Map.get(entry["id"], %{}) |> Map.take(~w(code name quantity notes))
        Map.merge(entry, changes)
      end)

    {:noreply, assign(socket, :record_entries, entries)}
  end

  def handle_event("record_action", %{"action" => action} = params, socket) do
    socket =
      if params["records"] do
        entries =
          Enum.map(socket.assigns.record_entries, fn entry ->
            changes =
              params["records"]
              |> Map.get(entry["id"], %{})
              |> Map.take(~w(code name quantity notes))

            Map.merge(entry, changes)
          end)

        assign(socket, :record_entries, entries)
      else
        socket
      end

    selected = Map.get(params, "id", socket.assigns.record_selected)

    case action do
      "create" ->
        id = to_string(socket.assigns.record_next_id)

        entry = %{
          "id" => id,
          "code" => "NEW-#{id}",
          "name" => "New entry",
          "quantity" => "1",
          "notes" => "",
          "status" => "Draft"
        }

        {:noreply,
         socket
         |> update(:record_entries, &(&1 ++ [entry]))
         |> assign(
           record_selected: id,
           record_next_id: socket.assigns.record_next_id + 1,
           record_mode: "enabled",
           record_message: "Added entry ##{id}."
         )}

      "read" ->
        {:noreply,
         assign(socket,
           record_selected: selected,
           record_mode: "text-disabled",
           record_message: "Viewing entry ##{selected}."
         )}

      "history" ->
        {:noreply, assign(socket, :record_message, "History requested for entry ##{selected}.")}

      "update" ->
        {:noreply,
         assign(socket,
           record_selected: selected,
           record_mode: "enabled",
           record_message: "Editing entry ##{selected}."
         )}

      "save" ->
        {:noreply,
         assign(socket,
           record_saved_entries: socket.assigns.record_entries,
           record_message: "Saved the sample entries for this session."
         )}

      action when action in ["send", "archive"] ->
        status = if action == "send", do: "Sent", else: "Archived"

        entries =
          Enum.map(socket.assigns.record_entries, fn entry ->
            if entry["id"] == selected, do: Map.put(entry, "status", status), else: entry
          end)

        {:noreply,
         assign(socket,
           record_entries: entries,
           record_selected: selected,
           record_message: "#{status} entry ##{selected}."
         )}

      "delete" ->
        entries = Enum.reject(socket.assigns.record_entries, &(&1["id"] == selected))
        next = List.first(entries)

        {:noreply,
         assign(socket,
           record_entries: entries,
           record_selected: next && next["id"],
           record_message: "Deleted entry ##{selected}."
         )}

      "back" ->
        entries = socket.assigns.record_saved_entries
        first = List.first(entries)

        {:noreply,
         assign(socket,
           record_entries: entries,
           record_selected: first && first["id"],
           record_mode: "text-disabled",
           record_message: "Returned to the last saved entries."
         )}
    end
  end

  def handle_event("upload_change", _params, socket), do: {:noreply, socket}

  def handle_event("upload_save", params, socket) do
    replacements = Map.get(params, "demo_files_replacements", %{})
    file_order = Map.new(Enum.with_index(Map.get(params, "demo_files_order", [])))

    files =
      consume_uploaded_entries(socket, :demo_files, fn %{path: path}, entry ->
        url =
          "data:#{MIME.from_path(entry.client_name)};base64,#{Base.encode64(File.read!(path))}"

        {:ok,
         {url, entry.client_name, Map.get(replacements, entry.ref),
          Map.get(file_order, entry.ref, map_size(file_order))}}
      end)
      |> Enum.sort_by(fn {_url, _name, _previous, index} -> index end)

    stored_files =
      if socket.assigns.showcase["uploads"]["selection"] == "single" and files != [] do
        Enum.map(files, fn {url, _name, _previous, _index} -> url end)
      else
        Enum.reduce(files, socket.assigns.stored_files, fn {url, _name, previous, _index},
                                                           stored ->
          case Enum.find_index(stored, &(&1 == previous)) do
            nil -> stored ++ [url]
            index -> List.replace_at(stored, index, url)
          end
        end)
        |> Enum.uniq()
      end

    {:noreply,
     socket
     |> assign(:stored_files, stored_files)
     |> assign(
       :preview_names,
       socket.assigns.preview_names
       |> Map.merge(Map.new(files, fn {url, name, _previous, _index} -> {url, name} end))
       |> Map.take(stored_files)
     )
     |> assign(:uploaded_names, Enum.map(files, fn {_url, name, _previous, _index} -> name end))}
  end

  def handle_event("remove_upload", %{"url" => url}, socket) do
    {:noreply,
     socket
     |> update(:stored_files, &List.delete(&1, url))
     |> update(:preview_names, &Map.delete(&1, url))}
  end

  def handle_event("cancel_upload", %{"ref" => ref}, socket) do
    {:noreply, cancel_upload(socket, :demo_files, ref)}
  end

  def handle_event("calendar_change", %{"event" => id}, socket) do
    {:noreply, assign(socket, :calendar_selected, id)}
  end

  def handle_event("calendar_change", %{"view" => view, "date" => date}, socket) do
    view = CalendarUtils.parse_view(view)
    cursor = Date.from_iso8601!(date)
    previous_view = socket.assigns.calendar_view

    change =
      if view == previous_view do
        Date.diff(cursor, socket.assigns.calendar_cursor)
      else
        views = Keyword.keys(CalendarUtils.views())
        Enum.find_index(views, &(&1 == view)) - Enum.find_index(views, &(&1 == previous_view))
      end

    socket = assign(socket, calendar_view: view, calendar_cursor: cursor)

    socket =
      if change != 0 do
        push_event(
          socket,
          "swipe",
          %{id: "calendar-showcase", direction: if(change > 0, do: "left", else: "right")},
          dispatch: :before
        )
      else
        socket
      end

    {:noreply, socket}
  end

  @impl true
  def handle_event("change_tab", %{"tab" => tab}, socket) when tab in ~w(local ecosystem) do
    cond do
      tab == socket.assigns.current_tab ->
        {:noreply, socket}

      socket.assigns.compact_layout? ->
        {:noreply, assign(socket, :current_tab, tab)}

      true ->
        {:noreply,
         socket
         |> assign(:current_tab, tab)
         |> push_event(
           "swipe",
           %{id: "dashboard-page", direction: if(tab == "ecosystem", do: "left", else: "right")},
           dispatch: :before
         )}
    end
  end

  def handle_event("change_tab", _params, socket), do: {:noreply, socket}

  def handle_event("change_component_tab", %{"tab" => tab}, socket) do
    group = socket.assigns.current_tab
    {^group, components} = List.keyfind(@compact_components, group, 0)

    if List.keymember?(components, tab, 0) do
      {:noreply, update(socket, :compact_component_tabs, &Map.put(&1, group, tab))}
    else
      {:noreply, socket}
    end
  end

  def handle_event("show_flash", %{"kind" => kind}, socket) when kind in ~w(info error warning) do
    {:noreply,
     put_flash(socket, String.to_existing_atom(kind), "Layout test #{kind} flash is alive.")}
  end

  @impl true
  def handle_event("dependency_change", params, socket) do
    dependency_params = Map.get(params, "dependency", %{})

    value = dependency_params["component_search"]

    paths = List.wrap(value)

    {:noreply,
     socket
     |> assign(
       :dependency_form,
       to_form(Map.put(dependency_params, "component_search", value), as: :dependency)
     )
     |> assign(
       :selected_dependencies,
       Enum.filter(@dependency_pages, &(&1.path in paths))
     )}
  end

  defp configure_showcase_preview(socket, section, options) do
    options =
      cond do
        section == "uploads" ->
          options =
            if socket.assigns.uploads.demo_files.entries != [],
              do: Map.delete(options, "selection"),
              else: options

          if Map.get(options, "selection", socket.assigns.showcase["uploads"]["selection"]) ==
               "multiple" or
               Map.get(options, "preview", socket.assigns.showcase["uploads"]["preview"]) not in [
                 true,
                 "true"
               ],
             do: Map.put(options, "editor", "false"),
             else: options

        section == "ui_kit" and Map.has_key?(options, "progress") ->
          progress =
            case Integer.parse(options["progress"]) do
              {value, ""} -> value |> max(0) |> min(100) |> Integer.to_string()
              _ -> socket.assigns.showcase["ui_kit"]["progress"]
            end

          Map.put(options, "progress", progress)

        true ->
          options
      end

    socket =
      case section do
        "cinder" ->
          if Map.has_key?(options, "layout") and
               options["layout"] != socket.assigns.showcase["cinder"]["layout"] do
            assign(socket, :cinder_preview_state, %{})
          else
            socket
          end

        "uploads" ->
          socket =
            assign(
              socket,
              :upload_mode,
              Map.get(options, "render_as", socket.assigns.upload_mode)
            )

          if options["selection"] &&
               options["selection"] != socket.assigns.showcase["uploads"]["selection"] do
            socket
            |> disallow_upload(:demo_files)
            |> allow_upload(
              :demo_files,
              Keyword.put(
                @upload_options,
                :max_entries,
                if(options["selection"] == "single", do: 1, else: 3)
              )
            )
          else
            socket
          end

        "actions" ->
          assign(socket,
            record_mode: Map.get(options, "render_as", socket.assigns.record_mode),
            record_columns:
              String.to_integer(
                Map.get(options, "columns", to_string(socket.assigns.record_columns))
              )
          )

        "combobox" ->
          if options["mode"] do
            params = socket.assigns.dependency_form.params

            value =
              if options["mode"] == "single",
                do: List.first(List.wrap(params["component_search"])),
                else: List.wrap(params["component_search"])

            socket
            |> assign(
              :dependency_form,
              to_form(Map.put(params, "component_search", value), as: :dependency)
            )
            |> assign(
              :selected_dependencies,
              Enum.filter(@dependency_pages, &(&1.path in List.wrap(value)))
            )
          else
            socket
          end

        _ ->
          socket
      end

    update(socket, :showcase, fn sections ->
      Map.update!(sections, section, fn current ->
        options
        |> Map.take(Map.keys(current))
        |> Enum.reduce(current, fn {option, value}, configured ->
          Map.put(
            configured,
            option,
            if(is_boolean(current[option]), do: value in [true, "true"], else: value)
          )
        end)
      end)
    end)
  end

  @impl true
  def handle_info({:cinder_preview_state_change, _id, state}, socket) do
    {:noreply,
     assign(
       socket,
       :cinder_preview_state,
       Map.new(state, fn {key, value} -> {to_string(key), value} end)
     )}
  end
end

defmodule OpenQRWeb.Dashboard.DesignStandardsLive.CinderEntry do
  use Ash.Resource, data_layer: :embedded

  actions do
    defaults []

    read :read do
      primary? true

      pagination do
        offset? true
        countable true
        required? false
      end

      manual fn query, _data_layer_query, _context ->
        sections = [
          "Core inputs",
          "Live uploads",
          "Record actions",
          "Calendar",
          "Timers",
          "Cinder collection",
          "Cinder table",
          "Cinder grid",
          "Combobox",
          "Buttons",
          "Tables",
          "Dialogs"
        ]

        entries =
          Enum.map(1..120, fn sequence ->
            number = sequence |> Integer.to_string() |> String.pad_leading(3, "0")
            suffix = sequence |> Integer.to_string(16) |> String.pad_leading(12, "0")
            section = Enum.at(sections, rem(sequence - 1, length(sections)))

            struct!(query.resource,
              id: "01a0f4c2-c400-7000-8000-#{suffix}",
              code: "EX#{number}",
              name: "#{section} example #{number}",
              description: "Sample #{section} record for pagination, filtering, and sorting.",
              level: rem(sequence - 1, 3) + 1,
              url: "/dashboard/dev_panel/design_standards?example=#{number}",
              sequence: sequence,
              state: if(rem(sequence, 4) == 0, do: :DISABLED, else: :ENABLED),
              inserted_at: ~U[2026-10-01 00:00:00Z],
              updated_at: ~U[2026-10-01 00:00:00Z]
            )
          end)

        with {:ok, matches} <-
               query |> Ash.Query.unset([:limit, :offset, :page]) |> Ash.Query.apply_to(entries),
             {:ok, page} <- Ash.Query.apply_to(query, entries) do
          {:ok, page, %{full_count: length(matches)}}
        end
      end
    end
  end

  attributes do
    uuid_v7_primary_key :id
    attribute :code, :string, allow_nil?: false, public?: true
    attribute :name, :string, allow_nil?: false, public?: true
    attribute :description, :string, public?: true
    attribute :level, :integer, public?: true
    attribute :url, :string, public?: true
    attribute :sequence, :integer, public?: true
    attribute :state, OpenQR.CoreUtils.Options.SitenavState, public?: true
    timestamps()
  end
end
