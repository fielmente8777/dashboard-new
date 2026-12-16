import { baseApi } from "./baseApi";

const api = baseApi.enhanceEndpoints({ addTagTypes: ["LeadForm"] });
const APP = { service: "app" };
const data = (response) => response?.data;

// The public lead capture forms of a location ("lead gen forms"), on gian-new
// (were nexon's /leadgen/*; same documents and shapes).
export const leadFormsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // every form of the location, each with its fields and look
    getLeadForms: build.query({
      query: (hid) => ({ url: "/api/v1/lead-forms", params: { hid } }),
      transformResponse: (response) => data(response) || [],
      providesTags: ["LeadForm"],
      extraOptions: APP,
    }),

    // the kinds of field a form can be built from (text, email, date, ...)
    getLeadFormFieldTypes: build.query({
      query: () => "/api/v1/lead-forms/field-types",
      transformResponse: (response) => data(response) || [],
      extraOptions: APP,
    }),

    // { hid, title }
    createLeadForm: build.mutation({
      query: ({ hid, title }) => ({
        url: "/api/v1/lead-forms",
        method: "POST",
        body: { hid: String(hid), title },
      }),
      transformResponse: data,
      invalidatesTags: ["LeadForm"],
      extraOptions: APP,
    }),

    // takes the whole form, as getLeadForms returned it, with the changes made
    updateLeadForm: build.mutation({
      query: (form) => ({
        url: `/api/v1/lead-forms/${encodeURIComponent(form.form_id)}`,
        method: "PUT",
        body: {
          hid: String(form.hId),
          title: form.title,
          description: form.description ?? null,
          status: form.status || "active",
          emailId: form.emailId ?? null,
          contact: form.contact != null ? String(form.contact) : null,
          form_cms: form.form_cms || {},
          form_fields: form.form_fields || [],
        },
      }),
      transformResponse: data,
      invalidatesTags: ["LeadForm"],
      extraOptions: APP,
    }),

    deleteLeadForm: build.mutation({
      query: (formId) => ({
        url: `/api/v1/lead-forms/${encodeURIComponent(formId)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["LeadForm"],
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetLeadFormsQuery,
  useGetLeadFormFieldTypesQuery,
  useCreateLeadFormMutation,
  useUpdateLeadFormMutation,
  useDeleteLeadFormMutation,
} = leadFormsApi;
