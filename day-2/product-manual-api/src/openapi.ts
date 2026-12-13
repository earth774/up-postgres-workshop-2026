const idParam = { name: "id", in: "path", required: true, schema: { type: "integer" } };
const ok = (d: string) => ({ description: d, content: { "application/json": { schema: { $ref: "#/components/schemas/Product" } } } });
const notFound = { description: "not found" };

export const openapi = {
  openapi: "3.0.3",
  info: { title: "Products API", version: "1.0.0" },
  components: {
    schemas: {
      Product: {
        type: "object",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          description: { type: "string", nullable: true },
          price: { type: "string", example: "99.5" },
          stock: { type: "integer" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ProductInput: {
        type: "object",
        required: ["name", "price"],
        properties: {
          name: { type: "string", example: "Keyboard" },
          description: { type: "string" },
          price: { type: "number", example: 99.5 },
          stock: { type: "integer", example: 10 },
        },
      },
    },
  },
  paths: {
    "/products": {
      get: { summary: "List products", responses: { 200: { description: "ok", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Product" } } } } } } },
      post: {
        summary: "Create product",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProductInput" } } } },
        responses: { 201: ok("created"), 400: { description: "validation error" } },
      },
    },
    "/products/{id}": {
      get: { summary: "Get product", parameters: [idParam], responses: { 200: ok("ok"), 404: notFound } },
      patch: {
        summary: "Update product (partial)",
        parameters: [idParam],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProductInput" } } } },
        responses: { 200: ok("updated"), 400: { description: "validation error" }, 404: notFound },
      },
      delete: { summary: "Delete product", parameters: [idParam], responses: { 204: { description: "deleted" }, 404: notFound } },
    },
  },
};