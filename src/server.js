require("dotenv").config();

const { createApp } = require("./app");
const { connectMongo } = require("./config/mongo");

const PORT = process.env.PORT;

async function main() {
  // Connect DB first so health can reflect real status
  await connectMongo();

  const app = createApp();
  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`bill-app-backend running on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start server:", err);
  process.exit(1);
});
