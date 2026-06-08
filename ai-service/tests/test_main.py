import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image

from main import (
    ExtractFaceResponse,
    ImageTag,
    app,
    get_face_embedding_engine,
    get_image_fetcher,
    get_tagging_engine,
)


class StubImageFetcher:
    async def fetch_image(self, image_url: str):
        if "unavailable" in image_url:
            raise HTTPException(status_code=502, detail="Unable to fetch image URL")

        return Image.new("RGB", (32, 32), "#2f9c7c")


class StubTaggingEngine:
    def generate_tags(self, image):
        return [
            ImageTag(tagName="stage lighting", confidence=0.982),
            ImageTag(tagName="concert", confidence=0.873),
        ]


class StubFaceEmbeddingEngine:
    def extract_embedding(self, image):
        return ExtractFaceResponse(
            embedding=[0.125] * 128,
            faceCount=1,
            modelName="stub-face-128d",
        )


@pytest.fixture(autouse=True)
def dependency_overrides():
    app.dependency_overrides[get_image_fetcher] = lambda: StubImageFetcher()
    app.dependency_overrides[get_tagging_engine] = lambda: StubTaggingEngine()
    app.dependency_overrides[get_face_embedding_engine] = lambda: StubFaceEmbeddingEngine()
    yield
    app.dependency_overrides.clear()


def test_health_endpoint():
    client = TestClient(app)
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_tag_image_returns_categorical_tags():
    client = TestClient(app)
    response = client.post(
        "/api/ai/tag-image",
        json={"imageUrl": "https://event-media-test.s3.amazonaws.com/photo.jpg"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["tags"] == [
        {"tagName": "stage lighting", "confidence": 0.982},
        {"tagName": "concert", "confidence": 0.873},
    ]
    assert payload["modelName"] == "google/vit-base-patch16-224"


def test_extract_face_returns_128_dimension_embedding():
    client = TestClient(app)
    response = client.post(
        "/api/ai/extract-face",
        json={"imageUrl": "https://event-media-test.s3.amazonaws.com/selfie.jpg"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["faceCount"] == 1
    assert payload["modelName"] == "stub-face-128d"
    assert len(payload["embedding"]) == 128
    assert payload["embedding"][0] == 0.125


def test_rejects_invalid_image_url_payload():
    client = TestClient(app)
    response = client.post("/api/ai/tag-image", json={"imageUrl": "not-a-url"})

    assert response.status_code == 422


def test_surfaces_image_fetch_failures():
    client = TestClient(app)
    response = client.post(
        "/api/ai/tag-image",
        json={"imageUrl": "https://event-media-test.s3.amazonaws.com/unavailable.jpg"},
    )

    assert response.status_code == 502
    assert response.json()["detail"] == "Unable to fetch image URL"
