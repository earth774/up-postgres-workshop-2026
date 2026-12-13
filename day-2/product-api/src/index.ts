import express from "express";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./openapi.js";
import { pets } from "./pets.js";
import { products } from "./products.js";

const app = express();

app.use(express.json());
app.use("/products", products);
app.use("/pets", pets);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));

app.listen(3000, () => {
  console.log("http://localhost:3000/docs");
});
