jest.mock("../src/config/firebase", () => ({
  firebaseAdminAuth: {
    verifyIdToken: jest.fn(),
  },
}));

jest.mock("../src/utils/email", () => ({
  sendEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../src/config/cloudinary", () => {
  const { Writable } = require("stream");

  return {
    __esModule: true,
    default: {
      uploader: {
        upload_stream: jest.fn((_options, callback) => {
          return new Writable({
            write(_chunk, _encoding, done) {
              done();
            },
            final(done) {
              callback(null, {
                secure_url:
                  "https://res.cloudinary.com/test/image/upload/room.png",
                public_id: "roomnest/listings/test-room",
              });
              done();
            },
          });
        }),

        destroy: jest.fn().mockResolvedValue({
          result: "ok",
        }),
      },
    },
  };
});
