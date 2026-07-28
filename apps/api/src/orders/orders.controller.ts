import { Body, Controller, Delete, Get, Param, Patch, Post, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { extname } from "path";
import { OrderPhotoType, UserRole } from "@prisma/client";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { AddPhotoDto, ConfirmScheduleDto, CreateOrderDto, CreateScheduleSlotDto, GenerateSlotsDto, MarkPaymentDto, PublicLeadDto, PublishOrderDto, ScheduleConfigDto, ScheduleOrderDto, TransitionOrderDto, UpdateQuoteDto } from "./orders.dto";
import { OrdersService } from "./orders.service";

@Controller("orders")
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  list() {
    return this.orders.list();
  }

  @Get("dashboard")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  dashboard() {
    return this.orders.dashboard();
  }

  @Get("agenda")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  agenda() {
    return this.orders.agenda();
  }

  @Get("available")
  @Roles(UserRole.WORKER)
  available(@CurrentUser() user: CurrentUser) {
    return this.orders.available(user);
  }

  @Get("my")
  @Roles(UserRole.WORKER)
  myOrders(@CurrentUser() user: CurrentUser) {
    return this.orders.myOrders(user);
  }

  @Post("schedule-slots")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  createScheduleSlot(@Body() dto: CreateScheduleSlotDto) {
    return this.orders.createScheduleSlot(dto);
  }

  @Get("schedule-slots/list")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  listScheduleSlots() {
    return this.orders.listScheduleSlots();
  }

  @Get("schedule-configs")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  listScheduleConfigs() {
    return this.orders.listScheduleConfigs();
  }

  @Post("schedule-configs")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  createScheduleConfig(@Body() dto: ScheduleConfigDto, @CurrentUser() user: CurrentUser) {
    return this.orders.createScheduleConfig(dto, user);
  }

  @Patch("schedule-configs/:id")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  updateScheduleConfig(@Param("id") id: string, @Body() dto: ScheduleConfigDto, @CurrentUser() user: CurrentUser) {
    return this.orders.updateScheduleConfig(id, dto, user);
  }

  @Delete("schedule-configs/:id")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  deleteScheduleConfig(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.deleteScheduleConfig(id, user);
  }

  @Post("schedule-slots/generate")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  generateSlots(@Body() dto: GenerateSlotsDto, @CurrentUser() user: CurrentUser) {
    return this.orders.generateSlots(dto, user);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: CurrentUser) {
    return this.orders.create(dto, user);
  }

  @Get(":id")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.WORKER)
  get(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.get(id, user);
  }

  @Patch(":id/publish")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  publish(@Param("id") id: string, @CurrentUser() user: CurrentUser, @Body() dto: PublishOrderDto) {
    return this.orders.publish(id, user, dto);
  }

  @Patch(":id/status")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  transition(@Param("id") id: string, @CurrentUser() user: CurrentUser, @Body() dto: TransitionOrderDto) {
    return this.orders.transition(id, dto, user);
  }

  @Patch(":id/quote")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  updateQuote(@Param("id") id: string, @CurrentUser() user: CurrentUser, @Body() dto: UpdateQuoteDto) {
    return this.orders.updateQuote(id, dto, user);
  }

  @Post(":id/send-quote")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  sendQuote(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.sendQuote(id, user);
  }

  @Post(":id/schedule")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  scheduleOrder(@Param("id") id: string, @CurrentUser() user: CurrentUser, @Body() dto: ScheduleOrderDto) {
    return this.orders.scheduleOrder(id, dto, user);
  }

  @Patch(":id/cancel")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  cancel(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.cancel(id, user);
  }

  @Post(":id/accept")
  @Roles(UserRole.WORKER)
  accept(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.accept(id, user);
  }

  @Post(":id/check-in")
  @Roles(UserRole.WORKER)
  checkIn(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.checkIn(id, user);
  }

  @Post(":id/photos")
  @Roles(UserRole.WORKER)
  addPhoto(@Param("id") id: string, @CurrentUser() user: CurrentUser, @Body() dto: AddPhotoDto) {
    return this.orders.addPhoto(id, user, dto);
  }

  @Post(":id/upload-photo")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.WORKER)
  @UseInterceptors(
    FileInterceptor("file", {
      storage: diskStorage({
        destination: "uploads",
        filename: (_req: unknown, file: { originalname: string }, cb: (error: Error | null, filename: string) => void) =>
          cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname)}`)
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
    })
  )
  uploadPhoto(@Param("id") id: string, @CurrentUser() user: CurrentUser, @UploadedFile() file: any, @Body("type") type: OrderPhotoType) {
    return this.orders.addUploadedPhoto(id, user, type ?? OrderPhotoType.ANTES, file);
  }

  @Post(":id/finish")
  @Roles(UserRole.WORKER)
  finish(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.finish(id, user);
  }

  @Post(":id/generate-schedule-link")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  generateScheduleLink(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.generateScheduleLink(id, user);
  }

  @Post(":id/customer-paid")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  markCustomerPaid(@Param("id") id: string, @CurrentUser() user: CurrentUser) {
    return this.orders.markCustomerPaid(id, user);
  }

  @Post(":id/payout-paid")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  markPayoutPaid(@Param("id") id: string, @CurrentUser() user: CurrentUser, @Body() dto: MarkPaymentDto) {
    return this.orders.markPayoutPaid(id, user, dto);
  }

}

@Controller("public")
export class PublicOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get("service-types")
  serviceTypes() {
    return this.orders.listPublicServiceTypes();
  }

  @Post("quote-requests")
  requestQuote(@Body() dto: PublicLeadDto) {
    return this.orders.publicLead(dto);
  }

  @Get("schedule-slots")
  listSlots() {
    return this.orders.listScheduleSlots();
  }

  @Post("schedule/:token")
  confirmSchedule(@Param("token") token: string, @Body() dto: ConfirmScheduleDto) {
    return this.orders.confirmSchedule(token, dto);
  }
}
