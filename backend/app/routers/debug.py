from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import models, schemas
from ..db import get_db
from ..services.execution import execute_debug_request
from .environments import get_environment_or_404

router = APIRouter(prefix="/debug", tags=["debug"])


@router.post("/execute", response_model=schemas.DebugExecutionResult)
async def execute_debug(
    payload: schemas.DebugExecutionRequest,
    session: Session = Depends(get_db),
) -> dict:
    environment: models.Environment | None = None
    if payload.environment_id is not None:
        environment = get_environment_or_404(session, payload.environment_id)
    return await execute_debug_request(payload, environment)
