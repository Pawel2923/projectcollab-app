import { asOptionalUtcIsoString } from "@/shared/datetime"
import type { User } from "../../domain/models/user"
import type { ApiUserDto } from "../dto/user-api.dto"

export class UserMapper {
  public static toDomain(dto: ApiUserDto): User {
    return {
      id: dto.id,
      email: dto.email,
      roles: Object.freeze([...dto.roles]),
      username: dto.username,
      registeredAt: asOptionalUtcIsoString(dto.registeredAt),
      isVerified: dto.isVerified,
      ...(dto.hasPassword !== undefined
        ? { hasPassword: dto.hasPassword }
        : {}),
      ...(dto.imageVersion !== undefined
        ? { imageVersion: dto.imageVersion }
        : {}),
      ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
    }
  }

  public static toDomainOrNull(
    dto: ApiUserDto | null | undefined
  ): User | null {
    if (!dto) {
      return null
    }
    return UserMapper.toDomain(dto)
  }
}
