import io
import os
import re
from functools import lru_cache
from typing import List

import httpx
import numpy as np
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from pydantic import AnyHttpUrl, BaseModel, ConfigDict, Field


class Settings(BaseModel):
    node_backend_origin: str = os.getenv("NODE_BACKEND_ORIGIN", "http://localhost:5000")
    image_fetch_timeout_seconds: float = float(os.getenv("IMAGE_FETCH_TIMEOUT_SECONDS", "8"))
    max_image_bytes: int = int(os.getenv("MAX_IMAGE_BYTES", str(15 * 1024 * 1024)))
    tag_model_name: str = os.getenv("AI_TAG_MODEL", "google/vit-base-patch16-224")
    tag_top_k: int = int(os.getenv("AI_TAG_TOP_K", "5"))


@lru_cache
def get_settings() -> Settings:
    return Settings()


class ImageUrlRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    image_url: AnyHttpUrl = Field(alias="imageUrl")


class ImageTag(BaseModel):
    tag_name: str = Field(alias="tagName")
    confidence: float = Field(ge=0, le=1)


class TagImageResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    tags: List[ImageTag]
    model_name: str = Field(alias="modelName")


class ExtractFaceResponse(BaseModel):
    embedding: List[float] = Field(min_length=128, max_length=128)
    face_count: int = Field(alias="faceCount", ge=1)
    model_name: str = Field(alias="modelName")


class ImageFetcher:
    def __init__(self, settings: Settings):
        self.settings = settings

    async def fetch_image(self, image_url: str) -> Image.Image:
        try:
            async with httpx.AsyncClient(timeout=self.settings.image_fetch_timeout_seconds) as client:
                response = await client.get(image_url, follow_redirects=True)
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=502, detail="Unable to fetch image URL") from exc

        if response.status_code >= 400:
            raise HTTPException(status_code=502, detail="Image URL returned an error")

        content_type = response.headers.get("content-type", "").lower()
        if content_type and not content_type.startswith("image/"):
            raise HTTPException(status_code=415, detail="URL content is not an image")

        if len(response.content) > self.settings.max_image_bytes:
            raise HTTPException(status_code=413, detail="Image exceeds maximum inference size")

        try:
            image = Image.open(io.BytesIO(response.content)).convert("RGB")
            image.load()
            return image
        except UnidentifiedImageError as exc:
            raise HTTPException(status_code=415, detail="Unable to decode image") from exc


class TaggingEngine:
    def __init__(self, settings: Settings):
        self.settings = settings
        self._pipeline = None

    def _load_pipeline(self):
        if self._pipeline is None:
            from transformers import pipeline

            self._pipeline = pipeline(
                task="image-classification",
                model=self.settings.tag_model_name,
                top_k=self.settings.tag_top_k,
            )

        return self._pipeline

    def generate_tags(self, image: Image.Image) -> List[ImageTag]:
        classifier = self._load_pipeline()
        raw_predictions = classifier(image)
        tags = []
        seen = set()

        for prediction in raw_predictions:
            label = normalize_label(str(prediction["label"]))
            confidence = float(prediction["score"])

            if label and label not in seen:
                seen.add(label)
                tags.append(ImageTag(tagName=label, confidence=round(confidence, 6)))

        return tags


class FaceEmbeddingEngine:
    model_name = "face_recognition-hog-128d"

    def extract_embedding(self, image: Image.Image) -> ExtractFaceResponse:
        import face_recognition

        image_array = np.array(image.convert("RGB"))
        face_locations = face_recognition.face_locations(image_array, model="hog")

        if not face_locations:
            raise HTTPException(status_code=422, detail="No face detected in image")

        encodings = face_recognition.face_encodings(
            image_array,
            known_face_locations=face_locations,
            num_jitters=1,
            model="small",
        )

        if not encodings:
            raise HTTPException(status_code=422, detail="Unable to extract face embedding")

        embedding = [round(float(value), 8) for value in encodings[0].tolist()]

        if len(embedding) != 128:
            raise HTTPException(status_code=500, detail="Face embedding dimension mismatch")

        return ExtractFaceResponse(
            embedding=embedding,
            faceCount=len(face_locations),
            modelName=self.model_name,
        )


def normalize_label(label: str) -> str:
    lowered = label.strip().lower()
    lowered = re.sub(r"[^a-z0-9\s-]", "", lowered)
    lowered = re.sub(r"\s+", " ", lowered)
    return lowered[:120]


@lru_cache
def get_tagging_engine() -> TaggingEngine:
    return TaggingEngine(get_settings())


@lru_cache
def get_face_embedding_engine() -> FaceEmbeddingEngine:
    return FaceEmbeddingEngine()


def get_image_fetcher() -> ImageFetcher:
    return ImageFetcher(get_settings())


app = FastAPI(title="Event Media AI Inference API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[get_settings().node_backend_origin],
    allow_credentials=True,
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/api/ai/tag-image", response_model=TagImageResponse)
async def tag_image(
    payload: ImageUrlRequest,
    image_fetcher: ImageFetcher = Depends(get_image_fetcher),
    tagging_engine: TaggingEngine = Depends(get_tagging_engine),
):
    image = await image_fetcher.fetch_image(str(payload.image_url))
    tags = tagging_engine.generate_tags(image)

    return TagImageResponse(
        tags=tags,
        modelName=get_settings().tag_model_name,
    )


@app.post("/api/ai/extract-face", response_model=ExtractFaceResponse)
async def extract_face(
    payload: ImageUrlRequest,
    image_fetcher: ImageFetcher = Depends(get_image_fetcher),
    face_embedding_engine: FaceEmbeddingEngine = Depends(get_face_embedding_engine),
):
    image = await image_fetcher.fetch_image(str(payload.image_url))
    return face_embedding_engine.extract_embedding(image)
