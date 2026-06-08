import { render, screen } from "@testing-library/react";
import PhotosOfMeGallery from "../components/PhotosOfMeGallery";

function okJson(payload) {
  return Promise.resolve({
    ok: true,
    headers: {
      get: () => "application/json"
    },
    json: async () => payload
  });
}

describe("PhotosOfMeGallery", () => {
  test("loads personalized photos from the media-user tag endpoint", async () => {
    global.fetch.mockReturnValueOnce(
      okJson({
        media: [
          {
            id: "media-1",
            eventName: "Open Gallery Night",
            originalFilename: "portrait.jpg",
            s3Url: "https://event-media-test.s3.amazonaws.com/portrait.jpg",
            mediaType: "Image"
          }
        ]
      })
    );

    render(<PhotosOfMeGallery token="member-token" refreshKey={0} />);

    expect(await screen.findByText("portrait.jpg")).toBeInTheDocument();
    expect(screen.getByText("Open Gallery Night")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/media/photos-of-me",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer member-token"
        })
      })
    );
  });
});
