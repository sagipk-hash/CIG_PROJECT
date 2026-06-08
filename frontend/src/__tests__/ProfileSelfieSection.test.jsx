import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfileSelfieSection from "../components/ProfileSelfieSection";

function okJson(payload) {
  return Promise.resolve({
    ok: true,
    headers: {
      get: () => "application/json"
    },
    json: async () => payload
  });
}

function okEmpty() {
  return Promise.resolve({
    ok: true,
    headers: {
      get: () => ""
    },
    json: async () => ({})
  });
}

describe("ProfileSelfieSection", () => {
  test("uploads a reference selfie to S3 and saves the extracted face profile", async () => {
    const user = userEvent.setup();
    const onProfileUpdated = jest.fn();
    const file = new File(["selfie"], "member-selfie.jpg", { type: "image/jpeg" });

    global.fetch
      .mockReturnValueOnce(
        okJson({
          uploadUrl: "https://event-media-test.s3.amazonaws.com/users/member/reference.jpg?signature=test",
          objectKey: "users/member/reference-selfies/reference.jpg",
          s3Url: "https://event-media-test.s3.amazonaws.com/users/member/reference-selfies/reference.jpg",
          mediaType: "Image",
          headers: {
            "Content-Type": "image/jpeg"
          }
        })
      )
      .mockReturnValueOnce(okEmpty())
      .mockReturnValueOnce(
        okJson({
          user: {
            id: "member-id",
            name: "Dev Club",
            role: "Club Member",
            referenceSelfieUrl:
              "https://event-media-test.s3.amazonaws.com/users/member/reference-selfies/reference.jpg",
            hasFaceEmbedding: true
          },
          modelName: "stub-face-128d",
          faceCount: 1
        })
      );

    render(
      <ProfileSelfieSection
        token="member-token"
        user={{ id: "member-id", name: "Dev Club", role: "Club Member" }}
        onProfileUpdated={onProfileUpdated}
      />
    );

    await user.upload(screen.getByLabelText(/reference selfie/i), file);
    await user.click(screen.getByRole("button", { name: /save face profile/i }));

    await waitFor(() => {
      expect(onProfileUpdated).toHaveBeenCalledWith(
        expect.objectContaining({
          hasFaceEmbedding: true
        })
      );
    });

    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      "http://localhost:4000/api/ai/users/me/reference-face/presign",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          fileName: "member-selfie.jpg",
          contentType: "image/jpeg",
          fileSize: file.size
        })
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "https://event-media-test.s3.amazonaws.com/users/member/reference.jpg?signature=test",
      expect.objectContaining({
        method: "PUT",
        body: file
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
      "http://localhost:4000/api/ai/users/me/reference-face",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          referenceSelfieUrl:
            "https://event-media-test.s3.amazonaws.com/users/member/reference-selfies/reference.jpg"
        })
      })
    );
  });
});
