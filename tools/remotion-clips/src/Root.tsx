import React from "react";
import { Composition } from "remotion";
import { AiCoach, MealLog, Program, Stats, WorkoutLog } from "./scenes";

const common = { durationInFrames: 96, fps: 30, width: 720, height: 1410 };

export const Root: React.FC = () => (
  <>
    <Composition id="meal-log" component={MealLog} {...common} />
    <Composition id="workout-log" component={WorkoutLog} {...common} />
    <Composition id="ai-coach" component={AiCoach} {...common} />
    <Composition id="program" component={Program} {...common} durationInFrames={204} />
    <Composition id="stats" component={Stats} {...common} />
  </>
);
