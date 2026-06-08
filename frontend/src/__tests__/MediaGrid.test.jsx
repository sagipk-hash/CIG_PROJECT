import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MediaGrid from "../components/MediaGrid";

function okJson(payload) {
  return Promise.resolve({
    ok: true,
    headers: {
      get: () => "application/json"
    },
    json: async () => payload
  });
}

describe("MediaGrid", () => {
  test("loads media and calls like, favorite, and comment endpoints", async () => {
    const user = userEvent.setup();
    const selectedEvent = {
      id: "event-1",
      name: "Open Gallery Night"
    };

    global.fetch
      .mockReturnValueOnce(
        okJson({
          media: [
            {
              id: "media-1",
              eventId: "event-1",
              uploadedBy: "photographer-id",
              s3Url: "https://event-media-test.s3.amazonaws.com/events/event-1/media/photo.jpg",
              mediaType: "Image",
              originalFilename: "photo.jpg",
              contentType: "image/jpeg",
              likeCount: 0,
              commentCount: 0,
              favoriteCount: 0,
              likedByCurrentUser: false,
              favoritedByCurrentUser: false
            }
          ]
        })
      )
      .mockReturnValueOnce(okJson({ liked: true, likeCount: 1 }))
      .mockReturnValueOnce(okJson({ favorited: true, favoriteCount: 1 }))
      .mockReturnValueOnce(
        okJson({
          comment: {
            id: "comment-1",
            mediaId: "media-1",
            userId: "member-id",
            body: "Great frame."
          }
        })
      );

    render(<MediaGrid token="member-token" selectedEvent={selectedEvent} refreshKey={0} />);

    expect(await screen.findByText("photo.jpg")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /like photo.jpg/i }));
    await user.click(screen.getByRole("button", { name: /favorite photo.jpg/i }));
    await user.type(screen.getByLabelText(/comment on photo.jpg/i), "Great frame.");
    await user.click(screen.getByRole("button", { name: /post comment for photo.jpg/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "http://localhost:4000/api/media/media-1/comments",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ body: "Great frame." })
        })
      );
    });

    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/media/media-1/likes",
      expect.objectContaining({ method: "POST" })
    );
    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/media/media-1/favorites",
      expect.objectContaining({ method: "POST" })
    );
  });
});
