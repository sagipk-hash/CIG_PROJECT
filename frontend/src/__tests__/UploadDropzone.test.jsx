import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UploadDropzone from "../components/UploadDropzone";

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

describe("UploadDropzone", () => {
  test("previews a file and performs presign, direct S3 PUT, and completion calls", async () => {
    const user = userEvent.setup();
    const onUploaded = jest.fn();
    const selectedEvent = {
      id: "event-1",
      name: "Open Gallery Night"
    };
    const file = new File(["image-content"], "gallery-photo.jpg", {
      type: "image/jpeg"
    });

    global.URL.createObjectURL = jest.fn(() => "blob:preview");
    global.URL.revokeObjectURL = jest.fn();
    global.fetch
      .mockReturnValueOnce(
        okJson({
          uploadUrl: "https://event-media-test.s3.amazonaws.com/upload?signature=test",
          objectKey: "events/event-1/media/gallery-photo.jpg",
          s3Url: "https://event-media-test.s3.amazonaws.com/events/event-1/media/gallery-photo.jpg",
          headers: {
            "Content-Type": "image/jpeg"
          },
          mediaType: "Image"
        })
      )
      .mockReturnValueOnce(okEmpty())
      .mockReturnValueOnce(
        okJson({
          media: {
            id: "media-1"
          }
        })
      );

    render(<UploadDropzone token="admin-token" selectedEvent={selectedEvent} onUploaded={onUploaded} />);

    await user.upload(screen.getByLabelText(/upload media/i), file);

    expect(await screen.findByAltText(/selected media preview/i)).toHaveAttribute("src", "blob:preview");

    await user.click(screen.getByRole("button", { name: /upload to s3/i }));

    await waitFor(() => {
      expect(onUploaded).toHaveBeenCalledTimes(1);
    });

    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      "http://localhost:4000/api/media/presign",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer admin-token"
        }),
        body: JSON.stringify({
          eventId: "event-1",
          fileName: "gallery-photo.jpg",
          contentType: "image/jpeg",
          fileSize: file.size
        })
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "https://event-media-test.s3.amazonaws.com/upload?signature=test",
      expect.objectContaining({
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": "image/jpeg"
        }
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
      "http://localhost:4000/api/media",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          eventId: "event-1",
          objectKey: "events/event-1/media/gallery-photo.jpg",
          s3Url: "https://event-media-test.s3.amazonaws.com/events/event-1/media/gallery-photo.jpg",
          mediaType: "Image",
          originalFilename: "gallery-photo.jpg",
          contentType: "image/jpeg"
        })
      })
    );
  });
});
