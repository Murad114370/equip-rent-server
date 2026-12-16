import { ObjectId } from "mongodb";

export const parseId = (id) =>
  /^[a-f\d]{24}$/i.test(id) ? new ObjectId(id) : null;