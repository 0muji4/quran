package com.tilawah.android.telemetry

import com.tilawah.android.app.AppError

object NoOpTelemetry : Telemetry {
    override fun event(name: String, attributes: Map<String, String>) = Unit

    override suspend fun <T> measure(name: String, block: suspend () -> T): T = block()

    override fun error(error: AppError, context: Map<String, String>) = Unit
}
