import mongoose, { type ClientSession } from "mongoose";

const runInTransaction = async <T>(
  callback: (session: ClientSession) => Promise<T>,
): Promise<T> => {
  const session = await mongoose.startSession();

  try {
    let result!: T;

    await session.withTransaction(async () => {
      result = await callback(session);
    });

    return result;
  } finally {
    await session.endSession();
  }
};

export default runInTransaction;
