import logging

from fastapi import APIRouter, HTTPException

from app.api.schemas import SummarizeRequest, SummarizeResponse
from app.services.summarizer import summarize

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/health")
async def health():
    return {"status": "ok"}


@router.post("/summarize", response_model=SummarizeResponse)
async def summarize_endpoint(request: SummarizeRequest):
    try:
        result = await summarize(
            url=request.url,
            title=request.title,
            content=request.content,
        )
    except Exception as e:
        logger.error("Summarization failed: %s", e)
        raise HTTPException(status_code=502, detail="Summarization service unavailable")

    return SummarizeResponse(**result)
