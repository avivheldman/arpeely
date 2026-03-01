import json
import logging
from collections.abc import AsyncGenerator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.api.schemas import SummarizeRequest, SummarizeResponse
from app.services.summarizer import summarize, summarize_stream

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


async def _sse_generator(request: SummarizeRequest) -> AsyncGenerator[str, None]:
    try:
        async for event in summarize_stream(
            url=request.url,
            title=request.title,
            content=request.content,
        ):
            yield f"data: {json.dumps(event)}\n\n"
    except Exception as e:
        logger.error("Streaming summarization failed: %s", e)
        yield f"data: {json.dumps({'error': str(e)})}\n\n"


@router.post("/summarize/stream")
async def summarize_stream_endpoint(request: SummarizeRequest):
    return StreamingResponse(
        _sse_generator(request),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
