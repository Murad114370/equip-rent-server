import { MongoClient } from 'mongodb';
import 'dotenv/config'
import express from "express"
import cors from "cors";
const client = new MongoClient(process.env.MONGODB_URI);

const app = express();

app.use(cors());
app.use(express.json());


export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const connectedClient = await connectToMongoDB();

const db = connectedClient.db("equip-rent")


app.listen(process.env.PORT || 5000, () => {
    console.log("Server is running on port 5000");
})