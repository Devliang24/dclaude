from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..db import get_db
from ..services.execution import execute_case
from .cases import get_case_or_404
from .environments import get_environment_or_404

router = APIRouter(tags=["executions"])


EXECUTION_LOAD_OPTIONS = (
    selectinload(models.Execution.case),
    selectinload(models.Execution.environment),
)


def get_execution_or_404(session: Session, execution_id: int) -> models.Execution:
    execution = session.scalar(select(models.Execution).options(*EXECUTION_LOAD_OPTIONS).where(models.Execution.id == execution_id))
    if execution is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Execution record not found.")
    return execution


@router.post("/cases/{case_id}/execute", response_model=schemas.ExecutionRead)
async def trigger_execution(
    case_id: int,
    payload: schemas.ExecutionTrigger,
    session: Session = Depends(get_db),
) -> models.Execution:
    case = get_case_or_404(session, case_id)
    environment = None
    if payload.environment_id is not None:
        environment = get_environment_or_404(session, payload.environment_id)
    elif case.default_environment_id is not None:
        environment = get_environment_or_404(session, case.default_environment_id)

    execution = await execute_case(session, case, environment)
    return get_execution_or_404(session, execution.id)


@router.get("/executions", response_model=list[schemas.ExecutionSummary])
def list_executions(session: Session = Depends(get_db)) -> list[models.Execution]:
    return list(
        session.scalars(
            select(models.Execution)
            .options(*EXECUTION_LOAD_OPTIONS)
            .order_by(models.Execution.created_at.desc())
        )
    )


@router.get("/executions/{execution_id}", response_model=schemas.ExecutionRead)
def get_execution(execution_id: int, session: Session = Depends(get_db)) -> models.Execution:
    return get_execution_or_404(session, execution_id)
