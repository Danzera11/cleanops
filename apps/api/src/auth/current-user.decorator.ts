import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export type CurrentUser = {
  sub: string;
  role: "ADMIN" | "OPERATOR" | "WORKER";
  workerId?: string;
  email: string;
};

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest().user as CurrentUser;
});
