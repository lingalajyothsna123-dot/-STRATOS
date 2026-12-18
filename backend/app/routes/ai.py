from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel, Field
from ..database import record
from ..services import ml

router = APIRouter(prefix="/ai")


class SoilIn(BaseModel):
    fines_pct: float = Field(ge=0, le=100); gravel_pct: float = Field(ge=0, le=100)
    liquid_limit: float = Field(ge=0, le=300); plasticity_index: float = Field(ge=0, le=250)
    cu: float = Field(default=1, gt=0); cc: float = Field(default=1, gt=0)


@router.post("/soil")
def soil(p: SoilIn):
    if p.fines_pct + p.gravel_pct > 100: raise HTTPException(422, "Fines + gravel cannot exceed 100 %")
    out = ml.predict_soil(p.fines_pct, p.gravel_pct, p.liquid_limit, p.plasticity_index, p.cu, p.cc)
    out["run_id"] = record("ai", f"Soil class prediction: {out['prediction']}", p.model_dump(), out); return out


class StrengthIn(BaseModel):
    cement: float = Field(ge=0, le=700); slag: float = Field(default=0, ge=0, le=400); fly_ash: float = Field(default=0, ge=0, le=300)
    water: float = Field(gt=0, le=300); superplasticizer: float = Field(default=0, ge=0, le=40)
    coarse_agg: float = Field(ge=0, le=1500); fine_agg: float = Field(ge=0, le=1200); age: int = Field(ge=1, le=365)


@router.post("/strength")
def strength(p: StrengthIn):
    out = ml.predict_strength(**p.model_dump())
    out["run_id"] = record("ai", f"Strength prediction: {out['predicted_strength_MPa']:.1f} MPa", p.model_dump(), out); return out


@router.get("/models")
def models():
    return {"soil": ml._load("soil.joblib", ml.train_soil)[1], "strength": ml._load("strength.joblib", ml.train_strength)[1], "road": ml.road_status()}


class TrainIn(BaseModel):
    folder: str = Field(min_length=1, description="Folder containing one sub-folder of images per class")


@router.post("/road/train")
def road_train(p: TrainIn):
    return ml.train_road(p.folder)


@router.get("/road/status")
def road_status(): return ml.road_status()


@router.post("/road/classify")
async def road_classify(file: UploadFile = File(...)):
    data = await file.read()
    if len(data) > 10 * 1024 * 1024: raise HTTPException(413, "Image larger than 10 MB")
    out = ml.classify_road(data)
    out["run_id"] = record("ai", f"Road image: {out['prediction']}", {"filename": file.filename}, out); return out
