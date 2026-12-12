type Schema = Record<string, unknown>;
type OperationBody = Schema & { multipart?: Schema };
type OperationOptions = {
  body?: OperationBody;
  query?: Record<string, string>;
  auth?: boolean;
  roles?: string;
};

const op = (
  tag: string,
  summary: string,
  { body, query, auth = true, roles }: OperationOptions = {},
) => ({
  tags: [tag],
  summary: roles ? `${summary} (${roles})` : summary,
  ...(auth && { security: [{ bearer: [] }] }),
  ...(query && {
    parameters: Object.entries(query).map(([name, type]) => ({
      name,
      in: "query",
      schema: { type },
    })),
  }),
  ...(body && {
    requestBody: {
      content: {
        [body.multipart ? "multipart/form-data" : "application/json"]: {
          schema: { type: "object", properties: body.multipart || body },
        },
      },
    },
  }),
  responses: {
    200: { description: "OK" },
    400: { description: "Validation error" },
    401: { description: "Unauthorised" },
  },
});
const s = { type: "string" };
const n = { type: "number" };
const id = [{ name: "id", in: "path", required: true, schema: s }];
const withId = <T extends { parameters?: unknown[] }>(o: T) => ({
  ...o,
  parameters: [...id, ...(o.parameters ?? [])],
});

const swaggerDocument = {
  openapi: "3.0.3",
  info: {
    title: "RoomNest API",
    version: "1.0.0",
    description:
      "REST API for the RoomNest student room-rental platform. Log in via /api/auth/login, then click Authorize and paste the accessToken.",
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: {
    "/api/auth/register": {
      post: op("Auth", "Create an account", {
        auth: false,
        body: {
          name: s,
          email: s,
          password: s,
          role: { type: "string", enum: ["student", "landlord"] },
          phone: s,
        },
      }),
    },
    "/api/auth/verify-email": {
      post: op("Auth", "Verify email with the emailed token", {
        auth: false,
        body: { token: s },
      }),
    },
    "/api/auth/resend-verification": {
      post: op("Auth", "Resend verification email", {
        auth: false,
        body: { email: s },
      }),
    },
    "/api/auth/login": {
      post: op("Auth", "Log in; returns accessToken and sets refresh cookie", {
        auth: false,
        body: { email: s, password: s },
      }),
    },
    "/api/auth/refresh": {
      post: op("Auth", "Exchange refresh cookie for a new access token", {
        auth: false,
      }),
    },
    "/api/auth/logout": {
      post: op("Auth", "Log out and revoke refresh tokens", { auth: false }),
    },
    "/api/auth/forgot-password": {
      post: op("Auth", "Email a password reset link", {
        auth: false,
        body: { email: s },
      }),
    },
    "/api/auth/reset-password": {
      post: op("Auth", "Reset password with the emailed token", {
        auth: false,
        body: { token: s, password: s },
      }),
    },
    "/api/auth/me": { get: op("Auth", "Current user") },
    "/api/users/me": {
      patch: op("Users", "Update profile", { body: { name: s, phone: s } }),
    },
    "/api/users/me/password": {
      post: op("Users", "Change password", {
        body: { currentPassword: s, newPassword: s },
      }),
    },
    "/api/listings": {
      get: op("Listings", "Search published listings", {
        auth: false,
        query: {
          q: "string",
          area: "string",
          roomType: "string",
          minRent: "number",
          maxRent: "number",
          sort: "string",
          page: "integer",
          limit: "integer",
        },
      }),
      post: op("Listings", "Create a listing", {
        roles: "landlord",
        body: {
          title: s,
          description: s,
          rent: n,
          deposit: n,
          area: s,
          city: s,
          address: s,
          lat: n,
          lng: n,
          roomType: s,
          beds: n,
          amenities: { type: "array", items: s },
          availableFrom: s,
          status: s,
        },
      }),
    },
    "/api/listings/areas": {
      get: op("Listings", "Areas with published listings", { auth: false }),
    },
    "/api/listings/mine": {
      get: op("Listings", "My listings", { roles: "landlord" }),
    },
    "/api/listings/{id}": {
      get: withId(
        op("Listings", "Listing details with reviews", { auth: false }),
      ),
      patch: withId(
        op("Listings", "Update a listing", {
          roles: "landlord",
          body: { title: s, rent: n, status: s },
        }),
      ),
      delete: withId(op("Listings", "Remove a listing", { roles: "landlord" })),
    },
    "/api/listings/{id}/photos": {
      post: withId(
        op("Listings", 'Upload photos (field "photos")', {
          roles: "landlord",
          body: {
            multipart: {
              photos: {
                type: "array",
                items: { type: "string", format: "binary" },
              },
            },
          },
        }),
      ),
      delete: withId(
        op("Listings", "Remove a photo", {
          roles: "landlord",
          body: { url: s },
        }),
      ),
    },
    "/api/listings/{id}/report": {
      post: withId(op("Listings", "Report a listing", { body: { reason: s } })),
    },
    "/api/bookings": {
      get: op(
        "Bookings",
        "My bookings (student) or bookings on my listings (landlord)",
        { query: { status: "string" } },
      ),
      post: op("Bookings", "Request a stay", {
        roles: "student",
        body: { listingId: s, moveIn: s, months: n, note: s },
      }),
    },
    "/api/bookings/{id}/cancel": {
      post: withId(op("Bookings", "Cancel a booking", { roles: "student" })),
    },
    "/api/bookings/{id}/accept": {
      post: withId(
        op(
          "Bookings",
          "Accept a request (checks date overlap in a transaction)",
          { roles: "landlord" },
        ),
      ),
    },
    "/api/bookings/{id}/decline": {
      post: withId(op("Bookings", "Decline a request", { roles: "landlord" })),
    },
    "/api/payments": { get: op("Payments", "Payment records") },
    "/api/payments/config": {
      get: op("Payments", "Whether the mock Khalti checkout is active"),
    },
    "/api/payments/khalti/initiate": {
      post: op("Payments", "Start Khalti checkout for an accepted booking", {
        roles: "student",
        body: { bookingId: s },
      }),
    },
    "/api/payments/khalti/verify": {
      post: op("Payments", "Verify a payment server-side via Khalti lookup", {
        roles: "student",
        body: { pidx: s },
      }),
    },
    "/api/reviews": {
      post: op("Reviews", "Review a completed stay", {
        roles: "student",
        body: { bookingId: s, rating: n, comment: s },
      }),
    },
    "/api/notifications": {
      get: op("Notifications", "Latest notifications and unread count"),
    },
    "/api/notifications/read-all": {
      post: op("Notifications", "Mark all as read"),
    },
    "/api/notifications/{id}/read": {
      post: withId(op("Notifications", "Mark one as read")),
    },
    "/api/landlord/stats": {
      get: op("Landlord", "Dashboard summary and 6-month series", {
        roles: "landlord",
      }),
    },
    "/api/admin/stats": {
      get: op("Admin", "Platform statistics", { roles: "admin" }),
    },
    "/api/admin/users": {
      get: op("Admin", "List users", {
        roles: "admin",
        query: { role: "string", pending: "string" },
      }),
    },
    "/api/admin/users/{id}": {
      patch: withId(
        op("Admin", "Approve landlord / suspend user", {
          roles: "admin",
          body: { status: s, landlordApproved: { type: "boolean" } },
        }),
      ),
    },
    "/api/admin/listings": {
      get: op("Admin", "List all listings", {
        roles: "admin",
        query: { status: "string" },
      }),
    },
    "/api/admin/listings/{id}": {
      patch: withId(
        op("Admin", "Hide or restore a listing", {
          roles: "admin",
          body: { status: s, hiddenReason: s },
        }),
      ),
    },
    "/api/admin/reports": {
      get: op("Admin", "Listing reports", { roles: "admin" }),
    },
    "/api/admin/reports/{id}": {
      patch: withId(
        op("Admin", "Resolve or dismiss a report", {
          roles: "admin",
          body: { status: s },
        }),
      ),
    },
  },
};

export default swaggerDocument;
