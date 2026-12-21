import { MongoClient } from "mongodb";

let client = null;
let clientPromise = null;

export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not defined in environment variables");
  }

  if (!clientPromise) {
    client = new MongoClient(uri);
    clientPromise = client.connect().catch((error) => {
      // ব্যর্থ হলে পরের request আবার চেষ্টা করবে
      clientPromise = null;
      client = null;
      throw error;
    });
  }

  await clientPromise;
  return client.db(process.env.DB_NAME || "equip-rent");
}

// সব collection এক জায়গায়। পরের ধাপগুলোতে এখান থেকেই নেবেন।
export async function getCollections() {
  const db = await getDb();
  return {
    users: db.collection("user"), // Better Auth-এর collection
    equipment: db.collection("equipment"),
    bookings: db.collection("bookings"),
    payments: db.collection("payments"),
    favorites: db.collection("favorites"),
    messages: db.collection("messages"),
  };
}
