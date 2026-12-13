export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Products API",
    version: "1.0.0",
    description: "CRUD ของสินค้า (workshop PostgreSQL)",
  },
  servers: [{ url: "http://localhost:3000" }],
  paths: {
    "/products": {
      get: {
        summary: "ดึงรายการสินค้าทั้งหมด",
        operationId: "listProducts",
        responses: {
          "200": {
            description: "รายการสินค้าเรียงตาม id",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/Product" } },
              },
            },
          },
        },
      },
      post: {
        summary: "สร้างสินค้าใหม่",
        operationId: "createProduct",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ProductInput" },
              example: { name: "Keyboard", price: 99.5 },
            },
          },
        },
        responses: {
          "201": {
            description: "สร้างสำเร็จ",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Product" } },
            },
          },
          "400": {
            description: "ข้อมูลไม่ผ่าน validation",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ValidationError" } },
            },
          },
        },
      },
    },
    "/products/{id}": {
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          description: "รหัสสินค้า",
          schema: { type: "integer" },
        },
      ],
      get: {
        summary: "ดึงสินค้าตาม id",
        operationId: "getProduct",
        responses: {
          "200": {
            description: "พบสินค้า",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Product" } },
            },
          },
          "404": {
            description: "ไม่พบสินค้า",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
            },
          },
        },
      },
      patch: {
        summary: "แก้ไขสินค้าบางฟิลด์",
        operationId: "updateProduct",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ProductPatch" },
              example: { stock: 7 },
            },
          },
        },
        responses: {
          "200": {
            description: "แก้ไขสำเร็จ",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Product" } },
            },
          },
          "400": {
            description: "ข้อมูลไม่ผ่าน validation",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ValidationError" } },
            },
          },
          "404": {
            description: "ไม่พบสินค้า",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
            },
          },
        },
      },
      delete: {
        summary: "ลบสินค้า",
        operationId: "deleteProduct",
        responses: {
          "204": { description: "ลบสำเร็จ (ไม่มี body)" },
          "404": {
            description: "ไม่พบสินค้า",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
            },
          },
        },
      },
    },
    "/pets": {
      get: {
        summary: "ดึงรายการสัตว์เลี้ยงทั้งหมด",
        operationId: "listPets",
        responses: {
          "200": {
            description: "รายการสัตว์เลี้ยงเรียงตาม id",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/Pet" } },
              },
            },
          },
        },
      },
      post: {
        summary: "สร้างสัตว์เลี้ยงใหม่",
        operationId: "createPet",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PetInput" },
              example: { name: "Mochi", age: 3 },
            },
          },
        },
        responses: {
          "201": {
            description: "สร้างสำเร็จ",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Pet" } },
            },
          },
          "400": {
            description: "ข้อมูลไม่ผ่าน validation",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ValidationError" } },
            },
          },
        },
      },
    },
    "/pets/{id}": {
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          description: "รหัสสัตว์เลี้ยง",
          schema: { type: "integer" },
        },
      ],
      get: {
        summary: "ดึงสัตว์เลี้ยงตาม id",
        operationId: "getPet",
        responses: {
          "200": {
            description: "พบสัตว์เลี้ยง",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Pet" } },
            },
          },
          "404": {
            description: "ไม่พบสัตว์เลี้ยง",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
            },
          },
        },
      },
      patch: {
        summary: "แก้ไขสัตว์เลี้ยงบางฟิลด์",
        operationId: "updatePet",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PetPatch" },
              example: { age: 4 },
            },
          },
        },
        responses: {
          "200": {
            description: "แก้ไขสำเร็จ",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Pet" } },
            },
          },
          "400": {
            description: "ข้อมูลไม่ผ่าน validation",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ValidationError" } },
            },
          },
          "404": {
            description: "ไม่พบสัตว์เลี้ยง",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
            },
          },
        },
      },
      delete: {
        summary: "ลบสัตว์เลี้ยง",
        operationId: "deletePet",
        responses: {
          "204": { description: "ลบสำเร็จ (ไม่มี body)" },
          "404": {
            description: "ไม่พบสัตว์เลี้ยง",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Product: {
        type: "object",
        required: ["id", "name", "description", "price", "stock", "createdAt", "updatedAt"],
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Keyboard" },
          description: { type: "string", nullable: true, example: "Mechanical keyboard" },
          price: { type: "string", example: "99.5", description: "Decimal แสดงเป็น string" },
          stock: { type: "integer", example: 7 },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ProductInput: {
        type: "object",
        required: ["name", "price"],
        properties: {
          name: { type: "string", minLength: 1, example: "Keyboard" },
          description: { type: "string" },
          price: { type: "number", minimum: 0, example: 99.5 },
          stock: { type: "integer", minimum: 0 },
        },
      },
      ProductPatch: {
        type: "object",
        properties: {
          name: { type: "string", minLength: 1 },
          description: { type: "string" },
          price: { type: "number", minimum: 0 },
          stock: { type: "integer", minimum: 0 },
        },
      },
      Pet: {
        type: "object",
        required: ["id", "name", "age", "createdAt", "updatedAt"],
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Mochi", description: "ถูก trim แล้วตอนบันทึก" },
          age: { type: "integer", minimum: 0, example: 3 },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      PetInput: {
        type: "object",
        required: ["name", "age"],
        properties: {
          name: { type: "string", minLength: 1, example: "Mochi", description: "trim ก่อนตรวจและบันทึก" },
          age: { type: "integer", minimum: 0, example: 3 },
        },
      },
      PetPatch: {
        type: "object",
        properties: {
          name: { type: "string", minLength: 1, description: "trim ก่อนตรวจและบันทึก" },
          age: { type: "integer", minimum: 0 },
        },
      },
      ValidationError: {
        type: "object",
        properties: {
          error: {
            type: "object",
            description: "ผลลัพธ์จาก Zod error.flatten()",
            properties: {
              formErrors: { type: "array", items: { type: "string" } },
              fieldErrors: { type: "object", additionalProperties: { type: "array", items: { type: "string" } } },
            },
          },
        },
      },
      NotFoundError: {
        type: "object",
        properties: {
          error: { type: "string", example: "not found" },
        },
      },
    },
  },
};
