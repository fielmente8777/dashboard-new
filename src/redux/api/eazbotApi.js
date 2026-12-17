import { baseApi } from "./baseApi";

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Eazbot"] });
const APP = { service: "app" };

// The Eazbot website chat widget of one location, on gian-new (was nexon's
// /leadeazbot/*; same document). The saved bot is
// { bot_name, email, contact, description, avatar_url, welcome_message,
//   fallback_message, chat_terminate_message, time_interval (seconds), active,
//   enable_live_chat, show_typing_indicator, show_eazotel_branding,
//   theme: { bg_color, text_color, button_color, button_text_color },
//   chat_flow: [{ key, question, type, active, options: [{ label, value, active }] }] }
export const eazbotApi = api.injectEndpoints({
  endpoints: (build) => ({
    // null when the location has no bot yet; the signed-in account's bot
    getEazbot: build.query({
      query: ({ hid }) => ({ url: "/api/v1/eazbot", params: { hid } }),
      transformResponse: (response) => response?.data ?? null,
      providesTags: ["Eazbot"],
      extraOptions: APP,
    }),

    // creates the bot, or saves its settings (colours flat, as the form keeps them)
    saveEazbot: build.mutation({
      query: ({ hid, bot }) => ({
        url: "/api/v1/eazbot",
        method: "PUT",
        params: { hid },
        body: bot,
      }),
      transformResponse: (response) => response?.data,
      invalidatesTags: ["Eazbot"],
      extraOptions: APP,
    }),
  }),
});

export const { useGetEazbotQuery, useSaveEazbotMutation } = eazbotApi;
