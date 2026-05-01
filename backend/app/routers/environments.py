from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..db import get_db

router = APIRouter(prefix="/environments", tags=["environments"])


def get_environment_or_404(session: Session, environment_id: int) -> models.Environment:
    environment = session.scalar(
        select(models.Environment)
        .options(selectinload(models.Environment.variables))
        .where(models.Environment.id == environment_id)
    )
    if environment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Environment not found.")
    return environment


def sync_variables(environment: models.Environment, variables: list[schemas.EnvironmentVariableWrite]) -> None:
    environment.variables.clear()
    environment.variables.extend(
        models.EnvironmentVariable(key=item.key.strip(), value=item.value)
        for item in variables
        if item.key.strip()
    )


@router.get("", response_model=list[schemas.EnvironmentRead])
def list_environments(session: Session = Depends(get_db)) -> list[models.Environment]:
    return list(
        session.scalars(
            select(models.Environment)
            .options(selectinload(models.Environment.variables))
            .order_by(models.Environment.updated_at.desc())
        )
    )


@router.post("", response_model=schemas.EnvironmentRead, status_code=status.HTTP_201_CREATED)
def create_environment(payload: schemas.EnvironmentCreate, session: Session = Depends(get_db)) -> models.Environment:
    environment = models.Environment(name=payload.name.strip(), base_url=payload.base_url)
    sync_variables(environment, payload.variables)
    session.add(environment)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Environment name already exists.") from exc
    session.refresh(environment)
    return get_environment_or_404(session, environment.id)


@router.get("/{environment_id}", response_model=schemas.EnvironmentRead)
def get_environment(environment_id: int, session: Session = Depends(get_db)) -> models.Environment:
    return get_environment_or_404(session, environment_id)


@router.put("/{environment_id}", response_model=schemas.EnvironmentRead)
def update_environment(
    environment_id: int,
    payload: schemas.EnvironmentUpdate,
    session: Session = Depends(get_db),
) -> models.Environment:
    environment = get_environment_or_404(session, environment_id)
    environment.name = payload.name.strip()
    environment.base_url = payload.base_url
    sync_variables(environment, payload.variables)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Environment name already exists.") from exc
    session.refresh(environment)
    return get_environment_or_404(session, environment.id)


@router.delete("/{environment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_environment(environment_id: int, session: Session = Depends(get_db)) -> None:
    environment = get_environment_or_404(session, environment_id)
    session.delete(environment)
    session.commit()
