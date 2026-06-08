import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdvancedSearchBar from "../components/AdvancedSearchBar";

function okJson(payload) {
  return Promise.resolve({
    ok: true,
    headers: {
      get: () => "application/json"
    },
    json: async () => payload
  });
}

describe("AdvancedSearchBar", () => {
  test("searches media by query and tag", async () => {
    const user = userEvent.setup();
    global.fetch.mockReturnValueOnce(
      okJson({
        media: [
          {
            id: "media-1",
            eventName: "Open Gallery Night",
            originalFilename: "concert-photo.jpg",
            s3Url: "https://event-media-test.s3.amazonaws.com/concert-photo.jpg",
            mediaType: "Image"
          }
        ]
      })
    );

    render(<AdvancedSearchBar token="member-token" />);

    await user.type(screen.getByLabelText(/search media/i), "concert");
    await user.type(screen.getByLabelText(/tag/i), "stage lighting");
    await user.click(screen.getByRole("button", { name: /search/i }));

    expect(await screen.findByText("concert-photo.jpg")).toBeInTheDocument();

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "http://localhost:4000/api/search/media?q=concert&tag=stage+lighting",
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: "Bearer member-token"
          })
        })
      );
    });
  });
});
