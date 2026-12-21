import ActivityKit
import Foundation

public struct CoachFitWorkoutRestAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public let exerciseName: String
        public let nextSetNumber: Int
        public let totalSets: Int
        public let endsAt: Date
        public let remainingSeconds: Int
        public let isPaused: Bool
        public let isCardio: Bool
        public let cardioStartedAt: Date
        public let cardioPausedSeconds: Int

        public init(
            exerciseName: String,
            nextSetNumber: Int,
            totalSets: Int,
            endsAt: Date,
            remainingSeconds: Int,
            isPaused: Bool,
            isCardio: Bool = false,
            cardioStartedAt: Date = Date(),
            cardioPausedSeconds: Int = 0
        ) {
            self.exerciseName = exerciseName
            self.nextSetNumber = nextSetNumber
            self.totalSets = totalSets
            self.endsAt = endsAt
            self.remainingSeconds = remainingSeconds
            self.isPaused = isPaused
            self.isCardio = isCardio
            self.cardioStartedAt = cardioStartedAt
            self.cardioPausedSeconds = cardioPausedSeconds
        }

        private enum CodingKeys: String, CodingKey {
            case exerciseName, nextSetNumber, totalSets, endsAt, remainingSeconds, isPaused
            case isCardio, cardioStartedAt, cardioPausedSeconds
        }

        public init(from decoder: Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            exerciseName = try container.decodeIfPresent(String.self, forKey: .exerciseName) ?? ""
            nextSetNumber = try container.decodeIfPresent(Int.self, forKey: .nextSetNumber) ?? 1
            totalSets = try container.decodeIfPresent(Int.self, forKey: .totalSets) ?? 1
            endsAt = try container.decodeIfPresent(Date.self, forKey: .endsAt) ?? Date()
            remainingSeconds = try container.decodeIfPresent(Int.self, forKey: .remainingSeconds) ?? 0
            isPaused = try container.decodeIfPresent(Bool.self, forKey: .isPaused) ?? false
            isCardio = try container.decodeIfPresent(Bool.self, forKey: .isCardio) ?? false
            cardioStartedAt = try container.decodeIfPresent(Date.self, forKey: .cardioStartedAt) ?? Date()
            cardioPausedSeconds = try container.decodeIfPresent(Int.self, forKey: .cardioPausedSeconds) ?? 0
        }
    }

    public let sessionKey: String

    public init(sessionKey: String) {
        self.sessionKey = sessionKey
    }
}
