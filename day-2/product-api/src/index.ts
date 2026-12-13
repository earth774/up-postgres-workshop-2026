import express from "express";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./openapi.js";
import { products } from "./products.js";

const app = express();

app.use(express.json());
app.use("/products", products);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));

app.listen(3000, () => {
  console.log("http://localhost:3000/docs");
});
