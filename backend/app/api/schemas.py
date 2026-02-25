from pydantic import BaseModel, Field


class SummarizeRequest(BaseModel):
    url: str
    title: str = ""
    content: str = Field(..., min_length=1)


class SummarizeResponse(BaseModel):
    summary: str
    model: str
    truncated: bool = False
